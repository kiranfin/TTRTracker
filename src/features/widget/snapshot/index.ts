export { LIVE_MATCH_KEYS, emptySnapshot } from './types';
export type { WidgetRecentMatch, WidgetGameLine, WidgetGameState, WidgetNextMatch, WidgetSeason, WidgetSnapshot, WidgetSnapshotChange } from './types';
export { readWidgetSnapshot, writeWidgetSnapshot, clearWidgetSnapshot, isWidgetPlaced, setWidgetPlaced } from './storage';
export { getOpponentName, buildSeason, buildMePatch, getNextMatchStartMs, getNextMatchEndMs, toWidgetNextMatch, pickNextMatches } from './build';
