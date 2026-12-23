import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import * as LiveFollow from '@/modules/live-follow';
import { requestNotificationPermission } from '@/src/features/notifications/permissions';
import { ensureChannels } from '@/src/features/notifications/notify';
import { getTranslator } from '@/src/features/notifications/texts';
import { getMeClub } from '@/src/storage/meClub';
import { getPollWindowEnd } from '@/src/utils/liveMeetings';
import { buildFollowDeepLink, getStoredAccent } from './context';
import { buildFollowState } from './state';
import { addFollow, getFollows, MAX_FOLLOWS, removeFollow, type Follow } from './storage';
import { isLoopRunning } from './task';
import { wakeLiveFollow } from './wake';

// What the UI needs: start and stop following, resume after a restart.

const STORAGE_PROMOTION_HINT = 'tttracker.liveFollow.promotionHint';
const STORAGE_NOW_BAR_HINT = 'tttracker.liveFollow.nowBarHint';
// Android 16: from here there are live updates (chip in the status bar, Now Bar) and the setting for it.
const LIVE_UPDATE_SDK = 36;
// Afterwards it checks whether the service really runs (it might have just ended when the start came).
const WATCHDOG_DELAYS_MS = [4000, 12000];

export const isLiveFollowSupported = LiveFollow.isLiveFollowSupported;
export { MAX_FOLLOWS };

export type StartFollowInput = {
  meetingId: string;
  routeParams: Record<string, string>;
  homeTeam: string;
  awayTeam: string;
  startMs: number | null;
  // Clubs of both sides, to recognize the own one
  homeClub?: { organization?: string; clubNumber?: string };
  awayClub?: { organization?: string; clubNumber?: string };
  // Only the debug simulation: pace and length (the own side is then the home team)
  sim?: Follow['sim'];
};

export type StartFollowResult =
  | 'started'
  | 'already'
  // schon drei Begegnungen
  | 'limit'
  // Notifications not allowed
  | 'permission'
  // Modul fehlt in diesem Build (Web, iOS, alter Dev Client)
  | 'unsupported'
  // the system refused to start the service
  | 'failed';

function sameClub(left?: { organization?: string; clubNumber?: string }, right?: { organization?: string; clubNumber?: string }) {
  return Boolean(left?.organization && left.clubNumber && left.organization === right?.organization && left.clubNumber === right?.clubNumber);
}

async function resolveOwnSide(input: StartFollowInput): Promise<Follow['ownSide']> {
  const club = await getMeClub().catch(() => null);

  if (!club) return null;

  if (sameClub(club, input.homeClub)) return 'home';
  if (sameClub(club, input.awayClub)) return 'guest';

  return null;
}

/** Initial state of the notification (still without a score: "connecting"). */
async function buildInitialState(follow: Follow) {
  const [{ t }, accentColor] = await Promise.all([getTranslator(), getStoredAccent()]);

  return buildFollowState(follow, null, {
    t,
    now: Date.now(),
    accentColor,
    deepLink: buildFollowDeepLink(follow),
    scoreAt: null,
    mode: 'normal',
  });
}

// If the start came exactly as the service was ending, it has no loop anymore. Then start once more.
function watchOnce(follow: Follow, delayIndex = 0) {
  const delay = WATCHDOG_DELAYS_MS[delayIndex];

  if (delay === undefined) return;

  setTimeout(() => {
    (async () => {
      const stillFollowed = (await getFollows()).some((entry) => entry.meetingId === follow.meetingId);

      if (!stillFollowed) return;

      if (!isLoopRunning() || !LiveFollow.getActive().includes(follow.meetingId)) {
        LiveFollow.start(await buildInitialState(follow));
        wakeLiveFollow();
      }

      watchOnce(follow, delayIndex + 1);
    })().catch(() => undefined);
  }, delay);
}

/** Starts following a meeting. Asks for the notification permission if needed. */
export async function startFollow(input: StartFollowInput): Promise<StartFollowResult> {
  if (!LiveFollow.isLiveFollowSupported) return 'unsupported';

  if ((await requestNotificationPermission()) !== 'granted') return 'permission';

  const follow: Follow = {
    meetingId: input.meetingId,
    routeParams: input.routeParams,
    homeTeam: input.homeTeam,
    awayTeam: input.awayTeam,
    startMs: input.startMs,
    startedAt: Date.now(),
    ownSide: input.sim ? 'home' : await resolveOwnSide(input),
    ...(input.sim ? { sim: input.sim } : {}),
  };

  // The final score arrives in the channel of the match notifications, which must be created beforehand.
  await ensureChannels().catch(() => undefined);

  const added = await addFollow(follow);

  if (added === 'exists') return 'already';
  if (added === 'limit') return 'limit';

  if (!LiveFollow.start(await buildInitialState(follow))) {
    await removeFollow(follow.meetingId);

    return 'failed';
  }

  wakeLiveFollow();
  watchOnce(follow);

  return 'started';
}

export async function stopFollow(meetingId: string) {
  LiveFollow.stop(meetingId);

  await removeFollow(meetingId);

  wakeLiveFollow();
}

/**
 * On opening the app: resume meetings that are still in the list but have no service anymore (process ended),
 * as long as the meeting can still be running. Outdated ones drop out of the list.
 */
export async function resumeFollows() {
  if (!LiveFollow.isLiveFollowSupported) return;

  const follows = await getFollows();

  if (follows.length === 0) return;

  const now = Date.now();
  const active = new Set(LiveFollow.getActive());

  for (const follow of follows) {
    // The state is unknown here, hence the generous window. The loop checks more precisely after the first
    // fetch.
    if (now > getPollWindowEnd(follow.startMs ?? follow.startedAt, true)) {
      await removeFollow(follow.meetingId);

      continue;
    }

    if (active.has(follow.meetingId)) continue;

    // The service must not start from the background, then the meeting stays in the list for the next
    // opening.
    if (LiveFollow.start(await buildInitialState(follow))) {
      wakeLiveFollow();
      watchOnce(follow);
    }
  }
}

/** Should the hint about the live update setting appear? Only once, only from Android 16, only if it is off. */
export async function shouldShowPromotionHint() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < LIVE_UPDATE_SDK) return false;
  if (!LiveFollow.isLiveFollowSupported || LiveFollow.canPostPromoted()) return false;

  return (await AsyncStorage.getItem(STORAGE_PROMOTION_HINT).catch(() => null)) === null;
}

export async function markPromotionHintShown() {
  await AsyncStorage.setItem(STORAGE_PROMOTION_HINT, '1').catch(() => undefined);
}

/** For the settings: is it Android 16 and may live updates be shown? null if the question does not apply. */
export function getLiveUpdatesAllowed(): boolean | null {
  if (Platform.OS !== 'android' || Number(Platform.Version) < LIVE_UPDATE_SDK || !LiveFollow.isLiveFollowSupported) return null;

  return LiveFollow.canPostPromoted();
}

export const openPromotionSettings = LiveFollow.openPromotionSettings;

export type { SamsungNowBarMode } from '@/modules/live-follow';
export const getSamsungNowBarMode = LiveFollow.getSamsungNowBarMode;
export const openDeveloperOptions = LiveFollow.openDeveloperOptions;
export const moveAppToBackground = LiveFollow.moveToBackground;

/**
 * Samsung with developer options on but without "Live notifications for all apps": then there is no Now Bar
 * (the Gemini way is deliberately off for this case). Point it out once, the button opens the developer
 * options.
 */
export async function shouldShowNowBarHint() {
  if (!LiveFollow.isLiveFollowSupported || LiveFollow.getSamsungNowBarMode() !== 'needsSetting') return false;

  return (await AsyncStorage.getItem(STORAGE_NOW_BAR_HINT).catch(() => null)) === null;
}

export async function markNowBarHintShown() {
  await AsyncStorage.setItem(STORAGE_NOW_BAR_HINT, '1').catch(() => undefined);
}

/**
 * Path of the page the last tap on a live notification should open ("/match/123?homeTeam=..."), null without
 * one. Readable only once. Comes from the deepLink of the state (buildFollowDeepLink), without the scheme of
 * the app.
 */
export function consumeFollowOpenPath() {
  const link = LiveFollow.consumeOpenRequest();

  if (!link) return null;

  return `/${link.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')}`;
}

export const addFollowOpenListener = LiveFollow.addOpenListener;
