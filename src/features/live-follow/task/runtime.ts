import * as LiveFollow from '@/modules/live-follow';
import { ttApi } from '@/src/api/tttracker';
import { getTranslator } from '@/src/features/notifications/texts';
import { publishFollowScore } from '@/src/features/widget/writers';
import type { MeetingScore } from '@/src/types/tttracker';
import { buildFollowDeepLink } from '../context';
import { buildFollowState, getFollowGameInfo, getScorePair, hasScoreStarted, NEW_FOLLOW_GRACE_MS, type FollowMode } from '../state';
import { fetchSimScore, isSimId } from '../simulator';
import { getFollows, removeFollow, type Follow } from '../storage';

// The headless task started by the service (Kotlin). It may only load modules without UI: no expo-router, no
// components. The phone fetches the score directly at myTischtennis (myttLive, own IP and own quota, not that
// of the server). Nothing in it may depend on JS timers, One UI pauses those in the background (also fetch,
// hence xhrFetch): the loop wakes up through the native timer of the service, a finished fetch wakes it, a
// hanging one is aborted.

// An empty list is only the end after this grace period: a meeting that is just being created must not get
// lost.
export const EMPTY_GRACE_MS = 3 * 1000;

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

export type Environment = {
  t: Awaited<ReturnType<typeof getTranslator>>['t'];
  // How many meetings are currently followed (sets the pace)
  follows: number;
  accentColor: string;
};

export const runtimes = new Map<string, Runtime>();

export function getRuntime(meetingId: string): Runtime {
  let runtime = runtimes.get(meetingId);

  if (!runtime) {
    runtime = { nextAt: 0, failures: 0, pausedUntil: 0, score: null, scoreAt: null, mode: 'normal', fetch: null };
    runtimes.set(meetingId, runtime);
  }

  return runtime;
}

export function push(follow: Follow, runtime: Runtime, env: Environment, now: number) {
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

/** Passes the score on to the "Next match" widget. Nothing without a score of the meeting (not started yet). */
export async function shareScore(follow: Follow, score: MeetingScore, at: number, finished: boolean) {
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

/** The score of a meeting: simulations come from the time, all others directly from myTischtennis. */
export async function fetchFollowScore(follow: Follow, signal: AbortSignal) {
  if (isSimId(follow.meetingId)) return { ...(await fetchSimScore(follow.meetingId)), quotaRemaining: null };

  return ttApi.getMeetingScoreFromDevice(follow.meetingId, { signal });
}

/** Forgets the state of a meeting. A running fetch is aborted and changes nothing afterwards. */
export function forget(meetingId: string) {
  runtimes.get(meetingId)?.fetch?.controller.abort();
  runtimes.delete(meetingId);
}

export async function drop(meetingId: string) {
  forget(meetingId);

  await removeFollow(meetingId);
}

/**
 * Reconciles the list of the app with the service. What the user ended in the notification disappears from
 * the list, even if the event never reached JS. What the service knows but the list does not is ended.
 */
export async function reconcile(): Promise<Follow[]> {
  // First the service, then the list: startFollow adds to the list before the service knows the meeting. The
  // other way round it would look as if the service knew a meeting that is not in the list, and it would be
  // ended.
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

  // Ended (button in the app or the notification): no fetch may bring the notification back.
  for (const id of [...runtimes.keys()]) {
    if (!kept.some((follow) => follow.meetingId === id)) forget(id);
  }

  return kept;
}
