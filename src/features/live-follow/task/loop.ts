import * as LiveFollow from '@/modules/live-follow';
import { setLiveActivity } from '@/src/api/debugStats';
import { getPauseUntilFromError } from '@/src/api/livePause';
import { getTranslator } from '@/src/features/notifications/texts';
import { buildFollowDeepLink, getStoredAccent } from '../context';
import { buildFollowState, errorBackoffDelay, FETCH_TIMEOUT_MS, isFollowFinished, MAX_PAUSE_WAIT_MS, nextFollowDelay, shouldGiveUp } from '../state';
import { SimMissingError } from '../simulator';
import { clearFollows, getFollows, removeFollow, type Follow } from '../storage';
import { getWakeVersion, sleepUntilWoken, wakeLiveFollow } from '../wake';
import { type Environment, getRuntime, runtimes, push, fetchFollowScore, shareScore, drop, reconcile, EMPTY_GRACE_MS, forget } from './runtime';

// The running loop. If the service restarts during its grace period before the end, its task joins it.
let currentRun: Promise<void> | null = null;

/** Is the loop running right now? The app checks this to detect an orphaned start (service just ended). */
export function isLoopRunning() {
  return currentRun !== null;
}

async function step(follow: Follow, env: Environment, signal: AbortSignal) {
  const runtime = getRuntime(follow.meetingId);
  const now = Date.now();
  // The own pause after a 429. A pause of the device (quota, verification) is reported by the fetch itself.
  const pausedUntil = runtime.pausedUntil;
  // If the meeting ended during the fetch or the loop gave up on the fetch, the result does not matter.
  const ownsResult = () => runtimes.get(follow.meetingId) === runtime && runtime.fetch?.controller.signal === signal;

  // During a pause only the old score would come back.
  if (pausedUntil > now) {
    runtime.nextAt = now + Math.min(pausedUntil - now + 1000, MAX_PAUSE_WAIT_MS);

    // The notification shows the pause once, not on every wake-up.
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
      // The final score stays in the widget, so before removal from the list (which would otherwise take the
      // score out).
      await shareScore(follow, score, doneAt, true);
      await drop(follow.meetingId);

      return;
    }

    if (shouldGiveUp(follow, score, doneAt)) {
      LiveFollow.stop(follow.meetingId);
      await drop(follow.meetingId);

      return;
    }

    // The next fetch is fixed before the widget writes: that must never hold up the pace of the notification.
    runtime.nextAt =
      doneAt + nextFollowDelay(follow, score, { follows: env.follows, quotaRemaining: response.quotaRemaining }, doneAt);
    push(follow, runtime, env, doneAt);
    await shareScore(follow, score, doneAt, false);
  } catch (error) {
    // Ended during the fetch: show nothing anymore. An abort because of a timeout counts as an error instead.
    if (!ownsResult()) return;

    // The simulation was ended while a fetch was still pending: the notification disappears too.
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

    // The last score stays, the row below says how old it is.
    if (runtime.score) push(follow, runtime, env, failedAt);
  }
}

/** Starts the fetch of a meeting without waiting for it. When it is done, the loop replans. */
function startStep(follow: Follow, env: Environment) {
  const runtime = getRuntime(follow.meetingId);
  const controller = new AbortController();

  runtime.fetch = { startedAt: Date.now(), controller };

  step(follow, env, controller.signal)
    .catch(() => {
      // An error in one meeting must not hold up the others, the next pass tries again.
      runtime.nextAt = Date.now() + errorBackoffDelay(1, follow.meetingId);
    })
    .finally(() => {
      if (runtime.fetch?.controller === controller) runtime.fetch = null;

      wakeLiveFollow();
    });
}

/** When the loop has something to do again: the next due fetch or the timeout of a running one. */
function nextWakeAt(follows: Follow[]) {
  const times = follows.map((follow) => {
    const runtime = getRuntime(follow.meetingId);

    if (!runtime.fetch) return runtime.nextAt;

    // An aborted fetch wakes the loop itself when it ends. Otherwise at the latest at giving up.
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

    // A fetch that hangs too long (network gone, dead zone) is aborted and counts as an error. If it does not
    // end after that either, the loop gives it up (its result then no longer counts) and starts a new one.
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
 * Entry of the headless task "LiveFollowTask". Runs until no meeting is followed anymore, afterwards the
 * service ends itself. New or ended meetings (wakeLiveFollow) and ending from the notification wake the loop.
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
      // An unexpected error ends following. Running notifications must not stay without a loop.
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
