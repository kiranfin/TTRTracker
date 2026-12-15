import { DEFAULT_SHORTCUTS, type ShortcutTarget, type TableTeamRef } from '../../config';
import { type WidgetFavoritePlayer } from '../../favorites';
import { type WidgetTable, type WidgetTableRow } from '../../tables';
import type { PreviewState } from './states';
import { HOUR_MS } from './time';

const SAMPLE_FAVORITES: [string, number, number | undefined][] = [
  ['Lena Beispiel', 1612, 12],
  ['Max Mustermann', 1580, -7],
  ['Jonas Test', 1498, 3],
  ['Sara Probe', 1475, 0],
  ['Tim Vorlage', 1431, -11],
  ['Anna Modell', 1402, 5],
  ['Kai Entwurf', 1388, -2],
  ['Mia Beispiel', 1376, 4],
  ['Leon Test', 1350, undefined],
  ['Nina Probe', 1322, -6],
  ['Paul Muster', 1301, 2],
  ['Eva Modell', 1288, 1],
];

export function sampleFavorites(state: PreviewState): WidgetFavoritePlayer[] {
  if (state === 'empty') return [];

  const count = state === 'many' ? SAMPLE_FAVORITES.length : 5;

  return SAMPLE_FAVORITES.slice(0, count).map(([name, ttr, delta], index) => ({ nuid: `fav${index}`, name, clubName: 'SV Musterstadt', ttr, delta }));
}

export const SAMPLE_TABLE_TEAM: TableTeamRef = {
  teamId: 'team1',
  teamName: 'TTV Pleidelsheim II',
  leagueName: 'Bezirksliga Nord',
  association: 'TTBW',
  season: '2026/27',
  groupId: '12345',
  leagueSlug: 'bezirksliga-nord',
};

const SAMPLE_TABLE_ROWS: [string, string, string][] = [
  ['SV Musterstadt', '10', '18:2'],
  ['TSV Beispiel', '10', '15:5'],
  ['TTC Vorbild', '10', '14:6'],
  ['TTV Pleidelsheim II', '10', '12:8'],
  ['TG Irgendwo', '10', '11:9'],
  ['SC Probe', '10', '10:10'],
  ['SV Entwurf', '10', '8:12'],
  ['TSV Modell', '10', '7:13'],
  ['TTC Vorlage', '10', '4:16'],
  ['SG Test', '10', '1:19'],
];

export function sampleTable(state: PreviewState, now: number): WidgetTable {
  const own = state === 'top' ? 0 : 3;
  const rows: WidgetTableRow[] = SAMPLE_TABLE_ROWS.map(([teamName, matches, points], index) => ({
    position: String(index + 1),
    teamName: index === own ? 'TTV Pleidelsheim II' : teamName === 'TTV Pleidelsheim II' ? 'SV Musterstadt' : teamName,
    matches,
    points,
    state: index < 2 ? 'promotion' : index >= SAMPLE_TABLE_ROWS.length - 2 ? 'relegation' : 'none',
  }));
  const shown = state === 'short' ? rows.slice(0, 4) : rows;

  return { leagueName: 'Bezirksliga Nord', rows: shown, ownIndex: own, fetchedAt: now - 2 * HOUR_MS };
}

export function sampleShortcuts(state: PreviewState): ShortcutTarget[] {
  return state === 'other' ? ['favorites', 'leagues', 'rankings', 'search'] : DEFAULT_SHORTCUTS;
}
