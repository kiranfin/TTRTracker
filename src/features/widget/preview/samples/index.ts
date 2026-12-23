import { createTranslator } from '@/src/features/notifications/texts';
import { type AppLanguage } from '@/src/i18n';
import { type WidgetEnv } from '../../env';
import { FAVORITES_WIDGET, GOAL_WIDGET, TABLE_WIDGET } from '../../names';
import { buildSampleSnapshot } from './snapshot';
import type { PreviewState } from './states';
import { MINUTE_MS } from './time';
import { SAMPLE_TABLE_TEAM, sampleFavorites, sampleShortcuts, sampleTable } from './lists';

// Sample data for the widget preview (development): every state the boards show in the design canvas.
// Times are relative to "now" so "Today", "in 3 days" and "As of 14:20" are always right.

/** The environment with which a widget is drawn in the preview. */
export function buildSampleEnv(widget: string, state: PreviewState, options: { accent: string; language: AppLanguage }): WidgetEnv {
  const now = Date.now();
  const snapshot = buildSampleSnapshot(widget, state, now);
  // Without an own value (no player chosen yet) the row "You" is missing
  const withoutMe = widget === FAVORITES_WIDGET && state === 'noMe';

  return {
    snapshot: withoutMe ? { ...snapshot, nuid: undefined, ttr: undefined, delta30: undefined } : snapshot,
    t: createTranslator(options.language),
    language: options.language,
    accent: options.accent,
    // The state "live" is a followed match, "running" runs without following
    followedIds: state === 'live' ? ['m1'] : state === 'test' ? ['sim-1'] : [],
    // Without a goal the widget shows the prompt, the "reached" goal is below the value
    goal: widget === GOAL_WIDGET ? (state === 'noGoal' ? null : state === 'reached' ? 1540 : 1600) : 1600,
    club: { organization: 'TTBW', clubNumber: '123' },
    // Table: no team chosen yet, or chosen but not loaded yet
    tableTeam: widget === TABLE_WIDGET && state === 'none' ? null : SAMPLE_TABLE_TEAM,
    table: widget === TABLE_WIDGET && state !== 'none' && state !== 'notLoaded' ? sampleTable(state, now) : null,
    shortcuts: sampleShortcuts(state),
    favorites: { players: sampleFavorites(state), asOf: now - 20 * MINUTE_MS },
    now,
  };
}

export { buildSampleSnapshot } from './snapshot';
export {
  COMBO_STATES,
  FAVORITES_STATES,
  GOAL_STATES,
  NEXT_MATCH_STATES,
  PREVIEW_SIZES,
  SEASON_STATES,
  SHORTCUTS_STATES,
  TABLE_STATES,
  TTR_STATES,
  getStatesFor,
  type PreviewState,
} from './states';
