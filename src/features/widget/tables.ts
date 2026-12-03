import AsyncStorage from '@react-native-async-storage/async-storage';

import { ttApi } from '@/src/api/tttracker';
import { findOwnRowIndex } from '@/src/features/league-details/ownTeam';
import { formatTablePoints, getPromotionState } from '@/src/features/league-details/utils';
import { getMeClub } from '@/src/storage/meClub';
import type { PromotionState, TableRow } from '@/src/types/tttracker';
import { normalizeTable } from '@/src/utils/normalizers';
import type { TableTeamRef } from './config';

// Die Tabellen der Tabellen-Widgets. Das Widget lädt nie selbst: die Konfiguration (beim Wählen der Mannschaft) und
// der Hintergrundtask legen sie hier ab, gezeichnet wird aus diesem Speicher. Je Mannschaft ein Eintrag, zwei
// Widgets mit derselben Mannschaft teilen ihn.

const STORAGE_TABLES = 'tttracker.widget.tables';

/** Länger als das behält ein Eintrag keine Zeilen: größere Ligen werden um die eigene Zeile herum gekürzt. */
export const MAX_TABLE_ROWS = 12;

export type WidgetTableRow = {
  position: string;
  teamName: string;
  // Spiele und Punkte wie in der Tabelle der App ("12:6")
  matches?: string;
  points?: string;
  state?: PromotionState;
};

export type WidgetTable = {
  leagueName: string;
  rows: WidgetTableRow[];
  // Index der eigenen Mannschaft in rows, -1 wenn keine Zeile passt
  ownIndex: number;
  fetchedAt: number;
};

type Tables = Record<string, WidgetTable>;

// Schreibzugriffe nacheinander, damit zwei Ladevorgänge sich nicht gegenseitig überschreiben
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

/** Entfernt die Tabellen von Mannschaften, die kein Widget mehr zeigt. */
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

/** Höchstens `MAX_TABLE_ROWS` Zeilen: bei einer größeren Liga ein Ausschnitt, der die eigene Zeile enthält. */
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
 * Lädt die Tabelle der Mannschaft (über dieselben Wege wie die App: Zwischenspeicher des Backends, Device Relay) und
 * legt sie ab. Ohne Zeilen oder bei einem Fehler bleibt der alte Stand stehen, das Ergebnis ist dann null.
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
