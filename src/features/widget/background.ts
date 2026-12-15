import { getPlayerHistoryData } from '@/src/utils/ttrHistory';
import { ApiError } from '@/src/api/client';

import { hasLocalMyttSession } from '@/src/api/myttData';

import { ttApi } from '@/src/api/tttracker';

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


// Keeps the widgets current when the app is not open: only what is older than the deadlines is reloaded, and
// only while a widget is on the home screen. The fetches run through the same ways as in the app (cache of
// the backend, device relay), so a widget makes no traffic of its own to myTischtennis.

const ME_STALE_MS = 3 * 60 * 60 * 1000;
const MATCH_STALE_MS = 3 * 60 * 60 * 1000;
// A table only changes with matches: at most every 6 hours, earlier only after a finished match of the club
const TABLE_STALE_MS = 6 * 60 * 60 * 1000;

async function refreshMe() {
  const nuid = await getMePlayerNuid();

  if (!nuid) {
    await publishNoPlayer();

    return;
  }

  // Without a connection to myTischtennis there is nothing to fetch here, the home screen delivers the public
  // value.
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

  // loadClubMatches reports the schedule to the widget itself.
  await loadClubMatches(MATCH_STALE_MS);
}

/**
 * When the last match of the club ended (according to the schedule in the widget state), null without a past
 * match.
 */
function getLastMatchEndMs(snapshot: WidgetSnapshot, now: number) {
  const ends = [snapshot.nextMatch, ...(snapshot.nextMatches ?? [])]
    .flatMap((match) => (match ? [getNextMatchEndMs(match)] : []))
    .filter((end): end is number => end !== null && end <= now);

  return ends.length > 0 ? Math.max(...ends) : null;
}

/** The tables of the chosen teams: after 6 hours or if a match ended since the last load. */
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

  // New tables redraw the table widgets
  if (results.some(Boolean)) await refreshWidgets();
}

/** The public TTR of the favorite players: at most every 6 hours and at most 6 fetches per run. */
async function refreshFavorites(snapshot: WidgetSnapshot) {
  const widgets = await listPlacedWidgets(FAVORITES_WIDGET);

  if (widgets.length === 0) return;

  const selections = await Promise.all(widgets.map((widget) => getFavoritesConfig(widget.widgetId)));

  // New values redraw the favorites widgets
  if (await refreshFavoritePlayers(selections, { meNuid: snapshot.nuid })) await refreshWidgets();
}

/** Reloads the values that are too old for the widgets. Without a widget on the home screen nothing happens. */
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
