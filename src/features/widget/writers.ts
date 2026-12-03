import type { HomeClubMatch } from '@/src/features/home/types';
import { getNotificationSettings } from '@/src/storage/notifications';
import type { MeClub } from '@/src/storage/meClub';
import type { NormalizedPlayerTtrHistory } from '@/src/types/tttracker';
import { publishWidgetData } from './index';
import { buildMePatch, pickNextMatch, readWidgetSnapshot, type WidgetSnapshot } from './snapshot';

// Die Stellen, an denen die App Werte für die Widgets meldet. Alle ohne eigenen Abruf: sie geben weiter, was die
// Startseite, die Checks und der Hintergrundtask ohnehin geladen haben.

// Kein Spieler gewählt: die Werte des Spielers verschwinden aus dem Widget.
const CLEARED_ME: Partial<WidgetSnapshot> = {
  nuid: undefined,
  name: undefined,
  ttr: undefined,
  qttr: undefined,
  maxTtr: undefined,
  winRate: undefined,
  delta30: undefined,
  series: [],
  recent: [],
  source: undefined,
  needsLogin: false,
  meAt: undefined,
};

/** Werte des Spielers. `asOf` ist der Zeitpunkt des Stands, bei einem gespeicherten Stand also nicht jetzt. */
export function publishMe(
  history: NormalizedPlayerTtrHistory,
  apiData: Record<string, unknown> | null,
  options: { source: 'history' | 'public'; asOf?: number },
) {
  return publishWidgetData(buildMePatch(history, apiData, { source: options.source, asOf: options.asOf ?? Date.now() }));
}

/**
 * Nur der öffentliche Wert (keine Verbindung zu myTischtennis). Hatte das Widget schon Werte aus dem Verlauf, bleiben
 * sie als letzter Stand stehen und das Widget bittet, myTischtennis neu zu verbinden. Sonst zeigt es den öffentlichen Wert.
 */
export async function publishPublicRating(history: NormalizedPlayerTtrHistory, asOf?: number) {
  const current = await readWidgetSnapshot();

  if (current.source === 'history' && current.ttr !== undefined && current.nuid === history.nuid) {
    await publishNeedsLogin();

    return;
  }

  await publishMe(history, null, { source: 'public', asOf });
}

export function publishNoPlayer() {
  return publishWidgetData(CLEARED_ME);
}

/** Die Verbindung zu myTischtennis ist abgelaufen: die letzten Werte bleiben, das Widget weist darauf hin. */
export function publishNeedsLogin() {
  return publishWidgetData({ needsLogin: true });
}

/** Nächstes Spiel aus dem Vereinsspielplan (berücksichtigt die in den Einstellungen gewählten Mannschaften). */
export async function publishNextMatch(matches: HomeClubMatch[], club: Pick<MeClub, 'clubNumber'> | null) {
  const settings = await getNotificationSettings();

  const picked = pickNextMatch(matches, settings.teamIds, club?.clubNumber);

  await publishWidgetData((current) => {
    const previous = current.nextMatch;

    // Der Spielplan kennt den Live Stand nicht: derselbe Eintrag behält ihn, bis der nächste Abruf des Verfolgens kommt.
    const nextMatch =
      picked && previous?.meetingId && previous.meetingId === picked.meetingId && previous.score
        ? { ...picked, status: 'live' as const, score: previous.score, scoreAt: previous.scoreAt, finished: previous.finished }
        : picked;

    return { hasClub: true, nextMatch, matchAt: Date.now() };
  });
}

/**
 * Live Stand der verfolgten Begegnung ins Widget "Nächstes Spiel", wenn es diese Begegnung zeigt. `score` ist "5:3",
 * undefined nimmt den Stand wieder heraus (Verfolgen beendet, aber nicht zu Ende gespielt).
 */
export function publishFollowScore(meetingId: string, update: { score?: string; at?: number; finished?: boolean; started?: boolean }) {
  return publishWidgetData((current) => {
    const match = current.nextMatch;

    if (!match || match.meetingId !== meetingId) return null;

    if (update.score === undefined) {
      // Ein Endstand bleibt stehen, auch wenn das Verfolgen danach von selbst endet.
      if (match.finished || (match.score === undefined && match.scoreAt === undefined)) return null;

      return { nextMatch: { ...match, score: undefined, scoreAt: undefined } };
    }

    return {
      nextMatch: {
        ...match,
        // Vor dem Beginn bleibt der Eintrag "geplant", auch wenn der Bericht schon "0:0" meldet.
        status: update.started ? ('live' as const) : match.status,
        score: update.score,
        scoreAt: update.at,
        finished: update.finished ? true : undefined,
      },
    };
  });
}

export function publishNoClub() {
  return publishWidgetData({ hasClub: false, nextMatch: null, matchAt: undefined });
}
