import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ClubTeam } from '@/src/types/tttracker';
import { getCurrentSeason } from '@/src/utils/dates';

// The settings of a single widget on the home screen (team of the table, targets of the quick access).
// Every widget has its own number, so there can be several tables with different teams. When a widget is removed, the handler cleans up its entry (removeWidgetConfig).

const STORAGE_PREFIX = 'tttracker.widget.config.';

function key(widgetId: number) {
  return `${STORAGE_PREFIX}${widgetId}`;
}

async function readConfig(widgetId: number): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key(widgetId));

    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeConfig(widgetId: number, value: unknown) {
  return AsyncStorage.setItem(key(widgetId), JSON.stringify(value));
}

export function removeWidgetConfig(widgetId: number) {
  return AsyncStorage.removeItem(key(widgetId)).catch(() => undefined);
}

// Tabelle ---------------------------------------------------------------------------------------------------------

/** The chosen team with everything needed to load its table (the team list is not always available). */
export type TableTeamRef = {
  teamId: string;
  teamName: string;
  leagueName: string;
  association: string;
  season: string;
  groupId: string;
  leagueSlug: string;
};

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** The team as a choice for the widget. Without association or group there is no table, then null. */
export function toTableTeamRef(team: ClubTeam): TableTeamRef | null {
  if (!team.association || !team.groupId) return null;

  return {
    teamId: team.teamId ?? team.id,
    teamName: team.teamName,
    leagueName: team.leagueName,
    association: team.association,
    season: team.season || getCurrentSeason(),
    groupId: team.groupId,
    leagueSlug: team.leagueSlug || 'x',
  };
}

export async function getTableConfig(widgetId: number): Promise<TableTeamRef | null> {
  const value = (await readConfig(widgetId)) as Partial<TableTeamRef> | null;

  if (!value || !isString(value.teamId) || !isString(value.association) || !isString(value.groupId)) return null;

  return {
    teamId: value.teamId,
    teamName: isString(value.teamName) ? value.teamName : '',
    leagueName: isString(value.leagueName) ? value.leagueName : '',
    association: value.association,
    season: isString(value.season) ? value.season : getCurrentSeason(),
    groupId: value.groupId,
    leagueSlug: isString(value.leagueSlug) ? value.leagueSlug : 'x',
  };
}

export function setTableConfig(widgetId: number, team: TableTeamRef) {
  return writeConfig(widgetId, team);
}

// Schnellzugriff --------------------------------------------------------------------------------------------------

export const SHORTCUT_TARGETS = ['search', 'profile', 'club', 'calculator', 'favorites', 'leagues', 'rankings'] as const;

export type ShortcutTarget = (typeof SHORTCUT_TARGETS)[number];

/** At most this many tiles fit into one widget (4x1). */
export const SHORTCUT_MAX = 4;

export const DEFAULT_SHORTCUTS: ShortcutTarget[] = ['search', 'profile', 'club', 'calculator'];

function isShortcutTarget(value: unknown): value is ShortcutTarget {
  return typeof value === 'string' && (SHORTCUT_TARGETS as readonly string[]).includes(value);
}

/** Without a stored choice (or with an empty one) the default: search, profile, club, calculator. */
export async function getShortcutsConfig(widgetId: number): Promise<ShortcutTarget[]> {
  const value = (await readConfig(widgetId)) as { targets?: unknown } | null;
  const targets = Array.isArray(value?.targets) ? value.targets.filter(isShortcutTarget) : [];
  const unique = targets.filter((target, index) => targets.indexOf(target) === index).slice(0, SHORTCUT_MAX);

  return unique.length > 0 ? unique : DEFAULT_SHORTCUTS;
}

export function setShortcutsConfig(widgetId: number, targets: ShortcutTarget[]) {
  return writeConfig(widgetId, { targets });
}

// Favoriten --------------------------------------------------------------------------------------------------------

/** At most this many favorites the largest widget (4x4) shows. */
export const FAVORITES_MAX = 8;

/** The chosen players (key as in `getFavoritePlayerKey`). Empty means: all favorites, sorted by TTR. */
export async function getFavoritesConfig(widgetId: number): Promise<string[]> {
  const value = (await readConfig(widgetId)) as { players?: unknown } | null;
  const players = Array.isArray(value?.players) ? value.players.filter(isString) : [];

  return players.filter((player, index) => players.indexOf(player) === index).slice(0, FAVORITES_MAX);
}

export function setFavoritesConfig(widgetId: number, players: string[]) {
  return writeConfig(widgetId, { players });
}
