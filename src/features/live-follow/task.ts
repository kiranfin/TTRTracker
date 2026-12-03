import * as LiveFollow from '@/modules/live-follow';
import { setLiveActivity } from '@/src/api/debugStats';
import { getPauseUntilFromError, getSharedPausedUntil } from '@/src/api/livePause';
import { ttApi } from '@/src/api/tttracker';
import { getTranslator } from '@/src/features/notifications/texts';
import { publishFollowScore } from '@/src/features/widget/writers';
import type { MeetingScore } from '@/src/types/tttracker';
import { LIVE_REFETCH_AGE_MS } from '@/src/utils/liveMeetings';
import { buildFollowDeepLink, getStoredAccent } from './context';
import {
  buildFollowState,
  errorBackoffDelay,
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
// Komponenten. Abrufe laufen wie im Vordergrund über apiGet (Device Relay, gleiche Warteschlange und Pausen).

// Eine leere Liste ist erst nach dieser Frist das Ende: eine Begegnung, die gerade angelegt wird, soll nicht verloren gehen.
const EMPTY_GRACE_MS = 3 * 1000;

type Runtime = {
  nextAt: number;
  failures: number;
  pausedUntil: number;
  score: MeetingScore | null;
  scoreAt: number | null;
  mode: FollowMode;
};

type Environment = {
  t: Awaited<ReturnType<typeof getTranslator>>['t'];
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
    runtime = { nextAt: 0, failures: 0, pausedUntil: 0, score: null, scoreAt: null, mode: 'normal' };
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

/** Der Spielstand einer Begegnung: Simulationen kommen aus der Zeit, alle anderen vom Backend. */
function fetchFollowScore(follow: Follow) {
  if (isSimId(follow.meetingId)) return fetchSimScore(follow.meetingId);

  return ttApi.getMeetingScore(follow.meetingId, { maxAgeMs: LIVE_REFETCH_AGE_MS });
}

async function drop(meetingId: string) {
  runtimes.delete(meetingId);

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

  return kept;
}

async function step(follow: Follow, env: Environment) {
  const runtime = getRuntime(follow.meetingId);
  const now = Date.now();
  // Die Simulation kennt nur ihre eigene Pause, eine echte Pause des Geräts oder Backends bremst sie nicht.
  const pausedUntil = isSimId(follow.meetingId) ? runtime.pausedUntil : Math.max(runtime.pausedUntil, getSharedPausedUntil());

  // Bei einer Pause (429 vom Backend oder vom Gerät bei myTischtennis) käme nur der alte Stand aus dem Zwischenspeicher.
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
    const response = await fetchFollowScore(follow);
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

    push(follow, runtime, env, doneAt);
    await shareScore(follow, score, doneAt, false);
    runtime.nextAt = doneAt + nextFollowDelay(follow, score, response.meta, doneAt);
  } catch (error) {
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
    const due = follows.filter((follow) => getRuntime(follow.meetingId).nextAt <= now);

    if (due.length > 0) {
      const [{ t }, accentColor] = await Promise.all([getTranslator(), getStoredAccent()]);

      // Die Abrufe gehen durch dieselbe Warteschlange des Geräts, parallel zu starten kostet nichts extra.
      await Promise.all(
        due.map((follow) =>
          step(follow, { t, accentColor }).catch(() => {
            // Ein Fehler bei einer Begegnung darf die anderen nicht aufhalten, der nächste Durchlauf versucht es erneut.
            getRuntime(follow.meetingId).nextAt = Date.now() + errorBackoffDelay(1, follow.meetingId);
          }),
        ),
      );
    }

    const remaining = await getFollows();
    const nextAt = Math.min(...remaining.map((follow) => getRuntime(follow.meetingId).nextAt), Date.now() + MAX_PAUSE_WAIT_MS);

    await sleepUntilWoken(nextAt - Date.now(), seenVersion);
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
      runtimes.clear();
      setLiveActivity('follow', 0);
    }
  })().finally(() => {
    currentRun = null;
  });

  currentRun = run;

  return run;
}
