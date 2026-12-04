import { ApiError } from '@/src/api/client';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { ttApi } from '@/src/api/tttracker';
import { getPlayerHistoryData } from '@/src/features/home/utils';
import { loadClubMatches } from '@/src/features/notifications/checks/matches';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { getMeClub } from '@/src/storage/meClub';
import { normalizePlayerTtrHistory } from '@/src/utils/normalizers';
import { getFreshness } from '@/src/utils/staleness';
import { getFavoritesConfig, getTableConfig, type TableTeamRef } from './config';
import { refreshFavoritePlayers } from './favorites';
import { FAVORITES_WIDGET, TABLE_WIDGET } from './names';
import { listPlacedWidgets, refreshWidgets } from './refresh';
import { getNextMatchEndMs, isWidgetPlaced, readWidgetSnapshot, type WidgetSnapshot } from './snapshot';
import { readTables, updateWidgetTable } from './tables';
import { publishMe, publishNeedsLogin, publishNoClub, publishNoPlayer } from './writers';

// Hält die Widgets aktuell, wenn die App nicht offen ist: nur was älter ist als die Fristen, wird neu geladen, und nur
// solange ein Widget auf dem Homescreen liegt. Die Abrufe laufen über dieselben Wege wie in der App (Zwischenspeicher
// des Backends, Device Relay), ein Widget macht also keinen eigenen Verkehr zu myTischtennis.

const ME_STALE_MS = 3 * 60 * 60 * 1000;
const MATCH_STALE_MS = 3 * 60 * 60 * 1000;
// Eine Tabelle ändert sich nur mit Spielen: höchstens alle 6 Stunden, früher nur nach einem beendeten Spiel des Vereins
const TABLE_STALE_MS = 6 * 60 * 60 * 1000;

async function refreshMe() {
  const nuid = await getMePlayerNuid();

  if (!nuid) {
    await publishNoPlayer();

    return;
  }

  // Ohne Verbindung zu myTischtennis gibt es hier nichts zu holen, den öffentlichen Wert liefert die Startseite.
  if (!(await hasLocalMyttSession())) return;

  try {
    const response = await ttApi.getPlayerTtrHistory(nuid, { maxAgeMs: ME_STALE_MS });
    const history = normalizePlayerTtrHistory(response);

    await publishMe(history, getPlayerHistoryData(response), { source: 'history', asOf: getFreshness(response.meta)?.since });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED') await publishNeedsLogin();
  }
}

async function refreshMatch() {
  const club = await getMeClub();

  if (!club) {
    await publishNoClub();

    return;
  }

  // loadClubMatches meldet den Spielplan selbst an das Widget.
  await loadClubMatches(MATCH_STALE_MS);
}

/** Wann das letzte Spiel des Vereins zu Ende ging (laut Spielplan im Widget Stand), null ohne ein vergangenes Spiel. */
function getLastMatchEndMs(snapshot: WidgetSnapshot, now: number) {
  const ends = [snapshot.nextMatch, ...(snapshot.nextMatches ?? [])]
    .flatMap((match) => (match ? [getNextMatchEndMs(match)] : []))
    .filter((end): end is number => end !== null && end <= now);

  return ends.length > 0 ? Math.max(...ends) : null;
}

/** Die Tabellen der gewählten Mannschaften: nach 6 Stunden oder wenn seit dem letzten Laden ein Spiel zu Ende ging. */
async function refreshTables(snapshot: WidgetSnapshot, now: number) {
  const widgets = await listPlacedWidgets(TABLE_WIDGET);
  const configs = await Promise.all(widgets.map((widget) => getTableConfig(widget.widgetId)));
  const teams = new Map<string, TableTeamRef>();

  for (const team of configs) if (team) teams.set(team.teamId, team);

  if (teams.size === 0) return;

  const tables = await readTables();
  const lastEnd = getLastMatchEndMs(snapshot, now);
  const due = [...teams.values()].filter((team) => {
    const entry = tables[team.teamId];

    return !entry || now - entry.fetchedAt > TABLE_STALE_MS || (lastEnd !== null && lastEnd > entry.fetchedAt);
  });

  if (due.length === 0) return;

  const results = await Promise.all(due.map((team) => updateWidgetTable(team)));

  // Neue Tabellen zeichnen die Tabellen-Widgets neu
  if (results.some(Boolean)) await refreshWidgets();
}

/** Die öffentlichen TTR der favorisierten Spieler: höchstens alle 6 Stunden und höchstens 6 Abrufe je Lauf. */
async function refreshFavorites(snapshot: WidgetSnapshot) {
  const widgets = await listPlacedWidgets(FAVORITES_WIDGET);

  if (widgets.length === 0) return;

  const selections = await Promise.all(widgets.map((widget) => getFavoritesConfig(widget.widgetId)));

  // Neue Werte zeichnen die Favoriten Widgets neu
  if (await refreshFavoritePlayers(selections, { meNuid: snapshot.nuid })) await refreshWidgets();
}

/** Lädt die Werte nach, die für die Widgets zu alt sind. Ohne Widget auf dem Homescreen passiert nichts. */
export async function refreshWidgetData() {
  if (!(await isWidgetPlaced())) return;

  const snapshot = await readWidgetSnapshot();
  const now = Date.now();

  const jobs: Promise<unknown>[] = [];

  if (!snapshot.meAt || now - snapshot.meAt > ME_STALE_MS) jobs.push(refreshMe());
  if (!snapshot.matchAt || now - snapshot.matchAt > MATCH_STALE_MS) jobs.push(refreshMatch());

  jobs.push(refreshTables(snapshot, now));
  jobs.push(refreshFavorites(snapshot));

  await Promise.allSettled(jobs);
}
