import AsyncStorage from '@react-native-async-storage/async-storage';

import { ttApi } from '@/src/api/tttracker';
import { findOwnRowIndex } from '@/src/features/league-details/ownTeam';
import { formatTablePoints, getPromotionState } from '@/src/features/league-details/utils';
import { getMeClub } from '@/src/storage/meClub';
import type { PromotionState, TableRow } from '@/src/types/tttracker';
import { normalizeTable } from '@/src/utils/normalizers';
import type { TableTeamRef } from './config';

// The tables of the table widgets. The widget never loads itself: the configuration (when choosing the team)
// and the background task store them here, drawing happens from this storage. One entry per team, two widgets
// with the same team share it.

const STORAGE_TABLES = 'tttracker.widget.tables';

/** An entry keeps no more rows than this: larger leagues are trimmed around the own row. */
export const MAX_TABLE_ROWS = 12;

export type WidgetTableRow = {
  position: string;
  teamName: string;
  // Games and points like in the table of the app ("12:6")
  matches?: string;
  points?: string;
  state?: PromotionState;
};

export type WidgetTable = {
  leagueName: string;
  rows: WidgetTableRow[];
  // Index of the own team in rows, -1 if no row fits
  ownIndex: number;
  fetchedAt: number;
};

type Tables = Record<string, WidgetTable>;

// Write one after another so two loads do not overwrite each other
let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);

  queue = run.catch(() => undefined);

  return run;
}

export async function readTables(): Promise<Tables> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_TABLES);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;

    return parsed && typeof parsed === 'object' ? (parsed as Tables) : {};
  } catch {
    return {};
  }
}

export async function readTable(teamId: string): Promise<WidgetTable | null> {
  return (await readTables())[teamId] ?? null;
}

function writeTable(teamId: string, table: WidgetTable) {
  return exclusive(async () => {
    const tables = await readTables();

    tables[teamId] = table;
    await AsyncStorage.setItem(STORAGE_TABLES, JSON.stringify(tables));
  });
}

/** Removes the tables of teams that no widget shows anymore. */
export function pruneTables(keepTeamIds: string[]) {
  return exclusive(async () => {
    const tables = await readTables();
    const kept = Object.fromEntries(Object.entries(tables).filter(([teamId]) => keepTeamIds.includes(teamId)));

    if (Object.keys(kept).length === Object.keys(tables).length) return;

    await AsyncStorage.setItem(STORAGE_TABLES, JSON.stringify(kept));
  });
}

function toWidgetRow(row: TableRow): WidgetTableRow {
  const points = row.points ?? (row.pointsWon && row.pointsLost ? `${row.pointsWon}:${row.pointsLost}` : undefined);

  return {
    position: row.position,
    teamName: row.teamName,
    matches: row.matches ?? row.games,
    points: points ? formatTablePoints(points) : undefined,
    state: getPromotionState(row),
  };
}

/** At most `MAX_TABLE_ROWS` rows: for a larger league a section that contains the own row. */
export function buildWidgetTable(
  rows: TableRow[],
  ownIndex: number,
  leagueName: string,
  fetchedAt: number,
): WidgetTable {
  const start = rows.length <= MAX_TABLE_ROWS || ownIndex < 0 ? 0 : Math.min(Math.max(0, ownIndex - Math.floor(MAX_TABLE_ROWS / 2)), rows.length - MAX_TABLE_ROWS);
  const slice = rows.slice(start, start + MAX_TABLE_ROWS);

  return { leagueName, rows: slice.map(toWidgetRow), ownIndex: ownIndex < 0 ? -1 : ownIndex - start, fetchedAt };
}

/**
 * Loads the table of the team (through the same ways as the app: cache of the backend, device relay) and
 * stores it. Without rows or on an error the old state stays, the result is then null.
 */
export async function updateWidgetTable(team: TableTeamRef): Promise<WidgetTable | null> {
  try {
    const rows = normalizeTable(await ttApi.getLeagueTable(team.association, team.season, team.groupId, team.leagueSlug, 'gesamt'));

    if (rows.length === 0) return null;

    const meClub = await getMeClub();
    const table = buildWidgetTable(rows, findOwnRowIndex(rows, team, meClub), team.leagueName, Date.now());

    await writeTable(team.teamId, table);

    return table;
  } catch {
    return null;
  }
}
