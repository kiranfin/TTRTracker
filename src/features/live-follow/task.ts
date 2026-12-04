import * as LiveFollow from '@/modules/live-follow';
import { setLiveActivity } from '@/src/api/debugStats';
import { getPauseUntilFromError } from '@/src/api/livePause';
import { ttApi } from '@/src/api/tttracker';
import { getTranslator } from '@/src/features/notifications/texts';
import { publishFollowScore } from '@/src/features/widget/writers';
import type { MeetingScore } from '@/src/types/tttracker';
import { buildFollowDeepLink, getStoredAccent } from './context';
import {
  buildFollowState,
  errorBackoffDelay,
  FETCH_TIMEOUT_MS,
  getFollowGameInfo,
  getScorePair,
  hasScoreStarted,
  isFollowFinished,
  MAX_PAUSE_WAIT_MS,
  nextFollowDelay,
  NEW_FOLLOW_GRACE_MS,
  shouldGiveUp,
  type FollowMode,
} from './state';
import { fetchSimScore, isSimId, SimMissingError } from './simulator';
import { clearFollows, getFollows, removeFollow, type Follow } from './storage';
import { getWakeVersion, sleepUntilWoken, wakeLiveFollow } from './wake';

// Der Headless Task, den der Dienst (Kotlin) startet. Er darf nur Module ohne UI laden: kein expo-router, keine
// Komponenten. Den Stand holt das Handy direkt bei myTischtennis (myttLive, eigene IP und eigenes Kontingent, nicht
// die des Servers). Nichts darin darf an JS Timern hängen, One UI pausiert die im Hintergrund (auch fetch, deshalb
// xhrFetch): die Schleife wacht über den nativen Timer des Dienstes auf, ein fertiger Abruf weckt sie, ein hängender
// wird abgebrochen.

// Eine leere Liste ist erst nach dieser Frist das Ende: eine Begegnung, die gerade angelegt wird, soll nicht verloren gehen.
const EMPTY_GRACE_MS = 3 * 1000;

type Runtime = {
  nextAt: number;
  failures: number;
  pausedUntil: number;
  score: MeetingScore | null;
  scoreAt: number | null;
  mode: FollowMode;
  // Laufender Abruf, null ohne
  fetch: { startedAt: number; controller: AbortController } | null;
};

type Environment = {
  t: Awaited<ReturnType<typeof getTranslator>>['t'];
  // Wie viele Begegnungen gerade verfolgt werden (bestimmt den Takt)
  follows: number;
  accentColor: string;
};

const runtimes = new Map<string, Runtime>();
// Die laufende Schleife. Startet der Dienst während ihrer Frist vor dem Ende neu, schließt sich sein Task ihr an.
let currentRun: Promise<void> | null = null;

/** Läuft die Schleife gerade? Die App prüft das, um einen verwaisten Start (Dienst gerade beendet) zu erkennen. */
export function isLoopRunning() {
  return currentRun !== null;
}

function getRuntime(meetingId: string): Runtime {
  let runtime = runtimes.get(meetingId);

  if (!runtime) {
    runtime = { nextAt: 0, failures: 0, pausedUntil: 0, score: null, scoreAt: null, mode: 'normal', fetch: null };
    runtimes.set(meetingId, runtime);
  }

  return runtime;
}

function push(follow: Follow, runtime: Runtime, env: Environment, now: number) {
  LiveFollow.update(
    buildFollowState(follow, runtime.score, {
      t: env.t,
      now,
      accentColor: env.accentColor,
      deepLink: buildFollowDeepLink(follow),
      scoreAt: runtime.scoreAt,
      mode: runtime.mode,
    }),
  );
}

/** Gibt den Stand an das Widget "Nächstes Spiel" weiter. Ohne Stand der Begegnung (noch nicht angefangen) nichts. */
async function shareScore(follow: Follow, score: MeetingScore, at: number, finished: boolean) {
  const pair = getScorePair(score);

  if (!pair) return;

  await publishFollowScore(follow.meetingId, {
    score: pair,
    at,
    finished,
    started: hasScoreStarted(score),
    ...getFollowGameInfo(score, follow.ownSide),
  });
}

/** Der Spielstand einer Begegnung: Simulationen kommen aus der Zeit, alle anderen direkt von myTischtennis. */
async function fetchFollowScore(follow: Follow, signal: AbortSignal) {
  if (isSimId(follow.meetingId)) return { ...(await fetchSimScore(follow.meetingId)), quotaRemaining: null };

  return ttApi.getMeetingScoreFromDevice(follow.meetingId, { signal });
}

/** Vergisst den Zustand einer Begegnung. Ein laufender Abruf wird abgebrochen und ändert danach nichts mehr. */
function forget(meetingId: string) {
  runtimes.get(meetingId)?.fetch?.controller.abort();
  runtimes.delete(meetingId);
}

async function drop(meetingId: string) {
  forget(meetingId);

  await removeFollow(meetingId);
}

/**
 * Gleicht die Liste der App mit dem Dienst ab. Was der Nutzer in der Benachrichtigung beendet hat, verschwindet aus
 * der Liste, auch wenn das Ereignis JS nie erreicht hat. Was der Dienst kennt, die Liste aber nicht, wird beendet.
 */
async function reconcile(): Promise<Follow[]> {
  // Erst der Dienst, dann die Liste: startFollow trägt in die Liste ein, bevor der Dienst die Begegnung kennt. Andersherum
  // sähe es aus, als kenne der Dienst eine Begegnung, die nicht in der Liste steht, und sie würde beendet.
  const active = new Set(LiveFollow.getActive());
  const follows = await getFollows();
  const now = Date.now();
  const kept: Follow[] = [];

  for (const follow of follows) {
    if (!active.has(follow.meetingId) && now - follow.startedAt > NEW_FOLLOW_GRACE_MS) {
      await drop(follow.meetingId);
    } else {
      kept.push(follow);
    }
  }

  for (const id of active) {
    if (!follows.some((follow) => follow.meetingId === id)) LiveFollow.stop(id);
  }

  // Beendet (Knopf in der App oder der Benachrichtigung): kein Abruf darf die Benachrichtigung zurückholen.
  for (const id of [...runtimes.keys()]) {
    if (!kept.some((follow) => follow.meetingId === id)) forget(id);
  }

  return kept;
}

async function step(follow: Follow, env: Environment, signal: AbortSignal) {
  const runtime = getRuntime(follow.meetingId);
  const now = Date.now();
  // Die eigene Pause nach einem 429. Eine Pause des Geräts (Kontingent, Verifizierung) meldet der Abruf selbst.
  const pausedUntil = runtime.pausedUntil;
  // Wurde die Begegnung während des Abrufs beendet oder hat die Schleife den Abruf aufgegeben, ist das Ergebnis egal.
  const ownsResult = () => runtimes.get(follow.meetingId) === runtime && runtime.fetch?.controller.signal === signal;

  // Bei einer Pause käme nur der alte Stand.
  if (pausedUntil > now) {
    runtime.nextAt = now + Math.min(pausedUntil - now + 1000, MAX_PAUSE_WAIT_MS);

    // Die Benachrichtigung zeigt die Pause einmal, nicht bei jedem Aufwachen.
    if (runtime.mode !== 'paused') {
      runtime.mode = 'paused';

      if (runtime.score) push(follow, runtime, env, now);
    }

    return;
  }

  try {
    const response = await fetchFollowScore(follow, signal);

    if (!ownsResult() || signal.aborted) return;

    const score = response.data;

    if (!score) throw new Error('empty score');

    const fetchedAt = response.meta?.fetchedAt === undefined ? NaN : new Date(response.meta.fetchedAt).getTime();
    const doneAt = Date.now();

    runtime.failures = 0;
    runtime.pausedUntil = 0;
    runtime.score = score;
    runtime.scoreAt = Number.isFinite(fetchedAt) ? fetchedAt : doneAt;
    runtime.mode = response.meta?.source === 'stale' ? 'stale' : 'normal';

    if (isFollowFinished(score)) {
      LiveFollow.finish(
        buildFollowState(follow, score, {
          t: env.t,
          now: doneAt,
          accentColor: env.accentColor,
          deepLink: buildFollowDeepLink(follow),
          scoreAt: runtime.scoreAt,
          mode: runtime.mode,
        }),
      );
      // Der Endstand bleibt im Widget stehen, deshalb vor dem Entfernen aus der Liste (das nimmt sonst den Stand heraus).
      await shareScore(follow, score, doneAt, true);
      await drop(follow.meetingId);

      return;
    }

    if (shouldGiveUp(follow, score, doneAt)) {
      LiveFollow.stop(follow.meetingId);
      await drop(follow.meetingId);

      return;
    }

    // Der nächste Abruf steht fest, bevor das Widget schreibt: das darf den Takt der Benachrichtigung nie aufhalten.
    runtime.nextAt =
      doneAt + nextFollowDelay(follow, score, { follows: env.follows, quotaRemaining: response.quotaRemaining }, doneAt);
    push(follow, runtime, env, doneAt);
    await shareScore(follow, score, doneAt, false);
  } catch (error) {
    // Beendet während des Abrufs: nichts mehr anzeigen. Ein Abbruch wegen Zeitüberschreitung zählt dagegen als Fehler.
    if (!ownsResult()) return;

    // Die Simulation wurde beendet, während noch ein Abruf anstand: auch die Benachrichtigung verschwindet.
    if (error instanceof SimMissingError) {
      LiveFollow.stop(follow.meetingId);
      await drop(follow.meetingId);

      return;
    }

    const failedAt = Date.now();
    const pauseUntil = getPauseUntilFromError(error);

    if (pauseUntil) {
      runtime.pausedUntil = Math.max(runtime.pausedUntil, pauseUntil);
      runtime.mode = 'paused';
      runtime.nextAt = failedAt + Math.min(pauseUntil - failedAt + 1000, MAX_PAUSE_WAIT_MS);
    } else {
      runtime.failures += 1;
      runtime.mode = 'stale';
      runtime.nextAt = failedAt + errorBackoffDelay(runtime.failures, follow.meetingId);
    }

    if (shouldGiveUp(follow, runtime.score, failedAt)) {
      LiveFollow.stop(follow.meetingId);
      await drop(follow.meetingId);

      return;
    }

    // Der letzte Stand bleibt stehen, die Zeile darunter sagt, wie alt er ist.
    if (runtime.score) push(follow, runtime, env, failedAt);
  }
}

/** Startet den Abruf einer Begegnung, ohne auf ihn zu warten. Ist er fertig, plant die Schleife neu. */
function startStep(follow: Follow, env: Environment) {
  const runtime = getRuntime(follow.meetingId);
  const controller = new AbortController();

  runtime.fetch = { startedAt: Date.now(), controller };

  step(follow, env, controller.signal)
    .catch(() => {
      // Ein Fehler bei einer Begegnung darf die anderen nicht aufhalten, der nächste Durchlauf versucht es erneut.
      runtime.nextAt = Date.now() + errorBackoffDelay(1, follow.meetingId);
    })
    .finally(() => {
      if (runtime.fetch?.controller === controller) runtime.fetch = null;

      wakeLiveFollow();
    });
}

/** Wann die Schleife wieder etwas zu tun hat: der nächste fällige Abruf oder das Zeitlimit eines laufenden. */
function nextWakeAt(follows: Follow[]) {
  const times = follows.map((follow) => {
    const runtime = getRuntime(follow.meetingId);

    if (!runtime.fetch) return runtime.nextAt;

    // Ein abgebrochener Abruf weckt die Schleife selbst, wenn er endet. Sonst spätestens zum Aufgeben.
    return runtime.fetch.startedAt + (runtime.fetch.controller.signal.aborted ? 2 : 1) * FETCH_TIMEOUT_MS;
  });

  return Math.min(...times, Date.now() + MAX_PAUSE_WAIT_MS);
}

async function runLoop() {
  while (true) {
    const seenVersion = getWakeVersion();
    const follows = await reconcile();

    if (follows.length === 0) {
      await sleepUntilWoken(EMPTY_GRACE_MS, seenVersion);

      if ((await reconcile()).length === 0) return;

      continue;
    }

    setLiveActivity('follow', follows.length);

    const now = Date.now();

    // Ein Abruf, der zu lange hängt (Netz weg, Funkloch), wird abgebrochen und zählt als Fehler. Endet er auch danach
    // nicht, gibt die Schleife ihn auf (sein Ergebnis zählt dann nicht mehr) und startet einen neuen.
    for (const follow of follows) {
      const runtime = getRuntime(follow.meetingId);
      const running = runtime.fetch;

      if (!running) continue;

      if (now - running.startedAt >= 2 * FETCH_TIMEOUT_MS) {
        runtime.fetch = null;
        runtime.nextAt = now;
      } else if (now - running.startedAt >= FETCH_TIMEOUT_MS) {
        running.controller.abort();
      }
    }

    const due = follows.filter((follow) => {
      const runtime = getRuntime(follow.meetingId);

      return !runtime.fetch && runtime.nextAt <= now;
    });

    if (due.length > 0) {
      const [{ t }, accentColor] = await Promise.all([getTranslator(), getStoredAccent()]);

      for (const follow of due) startStep(follow, { t, accentColor, follows: follows.length });
    }

    await sleepUntilWoken(nextWakeAt(await getFollows()) - Date.now(), seenVersion);
  }
}

/**
 * Einstieg des Headless Tasks "LiveFollowTask". Läuft, bis keine Begegnung mehr verfolgt wird, danach beendet sich
 * der Dienst. Neue oder beendete Begegnungen (wakeLiveFollow) und Beenden aus der Benachrichtigung wecken die Schleife.
 */
export function runLiveFollowTask(): Promise<void> {
  if (currentRun) return currentRun;

  const run = (async () => {
    const subscription = LiveFollow.addStopListener((meetingId) => {
      removeFollow(meetingId)
        .catch(() => undefined)
        .finally(wakeLiveFollow);
    });

    try {
      await runLoop();
    } catch {
      // Ein unerwarteter Fehler beendet das Verfolgen. Laufende Benachrichtigungen dürfen nicht ohne Schleife stehen bleiben.
      LiveFollow.stopAll();
      await clearFollows().catch(() => undefined);
    } finally {
      subscription.remove();
      [...runtimes.keys()].forEach(forget);
      setLiveActivity('follow', 0);
    }
  })().finally(() => {
    currentRun = null;
  });

  currentRun = run;

  return run;
}
