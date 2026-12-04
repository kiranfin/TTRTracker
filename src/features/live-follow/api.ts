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

// Was die Oberfläche braucht: Verfolgen starten und beenden, nach einem Neustart wieder aufnehmen.

const STORAGE_PROMOTION_HINT = 'tttracker.liveFollow.promotionHint';
const STORAGE_NOW_BAR_HINT = 'tttracker.liveFollow.nowBarHint';
// Android 16: ab hier gibt es Live Updates (Chip in der Statusleiste, Now Bar) und die Einstellung dafür.
const LIVE_UPDATE_SDK = 36;
// Danach wird nachgesehen, ob der Dienst wirklich läuft (er könnte gerade zu Ende gegangen sein, als der Start kam).
const WATCHDOG_DELAYS_MS = [4000, 12000];

export const isLiveFollowSupported = LiveFollow.isLiveFollowSupported;
export { MAX_FOLLOWS };

export type StartFollowInput = {
  meetingId: string;
  routeParams: Record<string, string>;
  homeTeam: string;
  awayTeam: string;
  startMs: number | null;
  // Vereine beider Seiten, um die eigene zu erkennen
  homeClub?: { organization?: string; clubNumber?: string };
  awayClub?: { organization?: string; clubNumber?: string };
  // Nur die Debug Simulation: Tempo und Länge (die eigene Seite ist dann das Heimteam)
  sim?: Follow['sim'];
};

export type StartFollowResult =
  | 'started'
  | 'already'
  // schon drei Begegnungen
  | 'limit'
  // Benachrichtigungen nicht erlaubt
  | 'permission'
  // Modul fehlt in diesem Build (Web, iOS, alter Dev Client)
  | 'unsupported'
  // das System hat den Start des Dienstes verweigert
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

/** Startzustand der Benachrichtigung (noch ohne Stand: "verbinde"). */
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

// Kam der Start genau, als der Dienst zu Ende ging, hat er keine Schleife mehr. Dann einmal neu starten.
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

/** Fängt an, eine Begegnung zu verfolgen. Fragt bei Bedarf nach der Berechtigung für Benachrichtigungen. */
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

  // Der Endstand kommt im Kanal der Spielbenachrichtigungen, der muss vorher angelegt sein.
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
 * Beim Öffnen der App: Begegnungen, die noch in der Liste stehen, aber keinen Dienst mehr haben (Prozess beendet),
 * wieder aufnehmen, solange die Begegnung noch laufen kann. Veraltete fliegen aus der Liste.
 */
export async function resumeFollows() {
  if (!LiveFollow.isLiveFollowSupported) return;

  const follows = await getFollows();

  if (follows.length === 0) return;

  const now = Date.now();
  const active = new Set(LiveFollow.getActive());

  for (const follow of follows) {
    // Hier ist der Stand unbekannt, deshalb das großzügige Fenster. Die Schleife prüft nach dem ersten Abruf genauer.
    if (now > getPollWindowEnd(follow.startMs ?? follow.startedAt, true)) {
      await removeFollow(follow.meetingId);

      continue;
    }

    if (active.has(follow.meetingId)) continue;

    // Aus dem Hintergrund darf der Dienst nicht starten, dann bleibt die Begegnung für das nächste Öffnen in der Liste.
    if (LiveFollow.start(await buildInitialState(follow))) {
      wakeLiveFollow();
      watchOnce(follow);
    }
  }
}

/** Soll der Hinweis auf die Live Update Einstellung kommen? Nur einmal, nur ab Android 16, nur wenn sie aus ist. */
export async function shouldShowPromotionHint() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < LIVE_UPDATE_SDK) return false;
  if (!LiveFollow.isLiveFollowSupported || LiveFollow.canPostPromoted()) return false;

  return (await AsyncStorage.getItem(STORAGE_PROMOTION_HINT).catch(() => null)) === null;
}

export async function markPromotionHintShown() {
  await AsyncStorage.setItem(STORAGE_PROMOTION_HINT, '1').catch(() => undefined);
}

/** Für die Einstellungen: ist Android 16 und dürfen Live Updates gezeigt werden? null, wenn die Frage nicht gilt. */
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
 * Samsung mit eingeschalteten Entwickleroptionen, aber ohne "Live notifications for all apps": dann gibt es keine Now
 * Bar (der Gemini Weg ist für diesen Fall bewusst aus). Einmal darauf hinweisen, der Knopf öffnet die Entwickleroptionen.
 */
export async function shouldShowNowBarHint() {
  if (!LiveFollow.isLiveFollowSupported || LiveFollow.getSamsungNowBarMode() !== 'needsSetting') return false;

  return (await AsyncStorage.getItem(STORAGE_NOW_BAR_HINT).catch(() => null)) === null;
}

export async function markNowBarHintShown() {
  await AsyncStorage.setItem(STORAGE_NOW_BAR_HINT, '1').catch(() => undefined);
}

/**
 * Pfad der Seite, die der letzte Tipp auf eine Live Benachrichtigung öffnen soll ("/match/123?homeTeam=..."), null
 * ohne. Nur einmal lesbar. Kommt aus dem deepLink des Zustands (buildFollowDeepLink), ohne das Schema der App.
 */
export function consumeFollowOpenPath() {
  const link = LiveFollow.consumeOpenRequest();

  if (!link) return null;

  return `/${link.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')}`;
}

export const addFollowOpenListener = LiveFollow.addOpenListener;
