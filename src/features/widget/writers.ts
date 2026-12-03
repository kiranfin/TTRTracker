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

  await publishWidgetData({
    hasClub: true,
    nextMatch: pickNextMatch(matches, settings.teamIds, club?.clubNumber),
    matchAt: Date.now(),
  });
}

export function publishNoClub() {
  return publishWidgetData({ hasClub: false, nextMatch: null, matchAt: undefined });
}
