import { COMBO_WIDGET, FAVORITES_WIDGET, GOAL_WIDGET, NEXT_MATCH_WIDGET, SEASON_WIDGET, SHORTCUTS_WIDGET, TABLE_WIDGET } from '../../names';

export const PREVIEW_SIZES = [
  { label: '2x1', width: 156, height: 80 },
  { label: '2x2', width: 156, height: 176 },
  { label: '3x2', width: 240, height: 176 },
  { label: '4x1', width: 324, height: 80 },
  { label: '4x2', width: 324, height: 176 },
  { label: '4x3', width: 324, height: 272 },
  { label: '4x4', width: 324, height: 368 },
] as const;

export const TTR_STATES = ['normal', 'noPlayer', 'noValue', 'public', 'needsLogin'] as const;

export const NEXT_MATCH_STATES = ['planned', 'soon', 'running', 'live', 'finished', 'test', 'none', 'noClub', 'notLoaded'] as const;

// Combo: the TTR states and the match states (value on the left, match on the right)

export const COMBO_STATES = ['normal', 'soon', 'live', 'finished', 'public', 'noPlayer', 'noMatch', 'noClub', 'notLoaded'] as const;

export const SEASON_STATES = ['normal', 'streak', 'noStreak', 'empty', 'public', 'noPlayer'] as const;

export const GOAL_STATES = ['normal', 'reached', 'noGoal', 'noPace', 'public', 'noPlayer'] as const;
// Favorites: five players, more than fit into the large widget, without own value, without favorites

export const FAVORITES_STATES = ['normal', 'many', 'noMe', 'empty'] as const;
// Table: own team in the middle, at the top, short league, no team chosen, not loaded yet

export const TABLE_STATES = ['normal', 'top', 'short', 'none', 'notLoaded'] as const;
// Quick access: the default (four targets) and another choice

export const SHORTCUTS_STATES = ['normal', 'other'] as const;

export type PreviewState =
  | (typeof TTR_STATES)[number]
  | (typeof NEXT_MATCH_STATES)[number]
  | (typeof COMBO_STATES)[number]
  | (typeof SEASON_STATES)[number]
  | (typeof GOAL_STATES)[number]
  | (typeof FAVORITES_STATES)[number]
  | (typeof TABLE_STATES)[number]
  | (typeof SHORTCUTS_STATES)[number];

export function getStatesFor(widget: string): readonly PreviewState[] {
  if (widget === NEXT_MATCH_WIDGET) return NEXT_MATCH_STATES;
  if (widget === COMBO_WIDGET) return COMBO_STATES;
  if (widget === SEASON_WIDGET) return SEASON_STATES;
  if (widget === GOAL_WIDGET) return GOAL_STATES;
  if (widget === FAVORITES_WIDGET) return FAVORITES_STATES;
  if (widget === TABLE_WIDGET) return TABLE_STATES;
  if (widget === SHORTCUTS_WIDGET) return SHORTCUTS_STATES;

  return TTR_STATES;
}
