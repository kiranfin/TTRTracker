import { getStoredAccent } from '@/src/features/live-follow/context';
import { SIM_WIDGET_KEEP_MS } from '@/src/features/live-follow/simulator';
import { getFollows } from '@/src/features/live-follow/storage';
import { formatDayMonth, getTranslator, localeFor, type Translate } from '@/src/features/notifications/texts';
import type { AppLanguage } from '@/src/i18n';
import { getMeClub } from '@/src/storage/meClub';
import { getTtrGoal } from '@/src/storage/ttrGoal';
import { FOLLOW_BEFORE_START_MS } from '@/src/utils/liveMeetings';
import { DEFAULT_SHORTCUTS, getFavoritesConfig, getShortcutsConfig, getTableConfig, type ShortcutTarget, type TableTeamRef } from './config';
import { EMPTY_FAVORITES, loadWidgetFavorites, type WidgetFavorites } from './favorites';
import { FAVORITES_WIDGET } from './names';
import { readTable, type WidgetTable } from './tables';
import { getNextMatchEndMs, getNextMatchStartMs, readWidgetSnapshot, type WidgetNextMatch, type WidgetSnapshot } from './snapshot';

// Everything a widget needs when drawing. It is read fresh from the stores because drawing also happens when
// the app is not running at all (headless).

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
// How many further matches the large widget shows as a list
const MORE_MATCHES = 3;

export type WidgetEnv = {
  snapshot: WidgetSnapshot;
  t: Translate;
  language: AppLanguage;
  // Accent color of the app
  accent: string;
  // Meetings that are currently running via "Follow live"
  followedIds: string[];
  // The TTR goal from the settings, null without a goal (the widget reads it itself when drawing)
  goal: number | null;
  // The club from the settings (target of the "Club" tile), null without a club
  club: { organization: string; clubNumber: string } | null;
  // Table: the chosen team of the widget (null: none chosen yet) and its stored table
  tableTeam: TableTeamRef | null;
  table: WidgetTable | null;
  // Quick access: the chosen targets of the widget
  shortcuts: ShortcutTarget[];
  // Favorites: the players the widget shows (only read for the favorites widget, otherwise empty)
  favorites: WidgetFavorites;
  now: number;
};

/** What belongs to a single widget (team, table, targets, favorites). Without a number the default. */
async function loadWidgetConfig(widgetId: number | undefined, widgetName: string | undefined) {
  if (widgetId === undefined) return { tableTeam: null, table: null, shortcuts: DEFAULT_SHORTCUTS, favorites: EMPTY_FAVORITES };

  const [tableTeam, shortcuts, favorites] = await Promise.all([
    getTableConfig(widgetId),
    getShortcutsConfig(widgetId),
    widgetName === FAVORITES_WIDGET ? getFavoritesConfig(widgetId).then((selection) => loadWidgetFavorites(selection)) : EMPTY_FAVORITES,
  ]);

  return { tableTeam, table: tableTeam ? await readTable(tableTeam.teamId) : null, shortcuts, favorites };
}

/**
 * The environment for drawing. `widgetId` is the number of the widget on the home screen, for its own
 * settings, `widgetName` its name (only the favorites widget reads the favorites).
 */
export async function loadWidgetEnv(widgetId?: number, widgetName?: string): Promise<WidgetEnv> {
  const [snapshot, { t, language }, accent, follows, goal, club, config] = await Promise.all([
    readWidgetSnapshot(),
    getTranslator(),
    getStoredAccent(),
    getFollows().catch(() => []),
    getTtrGoal(),
    getMeClub().catch(() => null),
    loadWidgetConfig(widgetId, widgetName),
  ]);

  return {
    snapshot,
    t,
    language,
    accent,
    followedIds: follows.map((follow) => follow.meetingId),
    goal,
    club: club ? { organization: club.organization, clubNumber: club.clubNumber } : null,
    ...config,
    now: Date.now(),
  };
}

function isSameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** "14:20" in lokaler Zeit. */
export function formatClockTime(ms: number) {
  const date = new Date(ms);

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "As of 14:20" on the same day, otherwise "As of 11.11.". Without a time null. */
export function formatAsOf(env: WidgetEnv, at: number | undefined) {
  if (!at) return null;

  const date = new Date(at);

  return isSameDay(date, new Date(env.now))
    ? env.t('widget.asOf', { time: formatClockTime(at) })
    : env.t('widget.asOfDay', { date: formatDayMonth(date) });
}

export function formatDelta(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return null;

  return value > 0 ? `+${value}` : String(value);
}

/** Weekday ("Sa"), day ("06"), month ("Dec") and "Sa 06.12." for a time. */
export function getDateParts(env: WidgetEnv, ms: number) {
  const date = new Date(ms);
  const locale = localeFor(env.language);
  const weekday = date.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
  const month = date.toLocaleDateString(locale, { month: 'short' }).replace('.', '');

  return { weekday, day: pad(date.getDate()), month, label: `${weekday} ${formatDayMonth(date)}` };
}

/** Is the time today, tomorrow or later (by local calendar day)? */
export function getDayKind(env: WidgetEnv, ms: number): 'today' | 'tomorrow' | 'later' {
  const date = new Date(ms);

  if (isSameDay(date, new Date(env.now))) return 'today';

  return isSameDay(date, new Date(env.now + 24 * HOUR_MS)) ? 'tomorrow' : 'later';
}

/** "Heute 18:30", "Morgen 18:30" oder "Sa 18:30". */
export function formatWhenShort(env: WidgetEnv, startMs: number | null, time: string) {
  if (startMs === null) return time;

  const kind = getDayKind(env, startMs);

  if (kind === 'today') return env.t('widget.today', { time }).trim();
  if (kind === 'tomorrow') return env.t('widget.tomorrow', { time }).trim();

  return [getDateParts(env, startMs).weekday, time].filter(Boolean).join(' ');
}

/** "in 40 min", "in 3 hrs", "tomorrow", "in 3 days". If the start is behind us, empty. */
export function formatUntil(env: WidgetEnv, startMs: number) {
  const diff = startMs - env.now;

  if (diff <= 0) return '';
  if (diff < HOUR_MS) return env.t('widget.inMinutes', { n: Math.max(1, Math.round(diff / MINUTE_MS)) });
  if (diff < 12 * HOUR_MS) return env.t('widget.inHours', { n: Math.round(diff / HOUR_MS) });

  const today = new Date(env.now);
  const start = new Date(startMs);
  const days = Math.round(
    (new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime() -
      new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
      (24 * HOUR_MS),
  );

  if (days <= 0) return env.t('widget.today', { time: '' }).trim();
  if (days === 1) return env.t('widget.tomorrowShort');

  return env.t('widget.inDays', { n: days });
}

// What belongs to the meeting when it is running or starts soon
type NextMatchLive = {
  match: WidgetNextMatch;
  // Beginn in lokaler Zeit, null ohne Datum
  startMs: number | null;
  // Score "5:3" while it is followed (or the final score), and when it was fetched
  score?: string;
  scoreAt?: number;
  finished: boolean;
  // Is the meeting currently followed?
  followed: boolean;
  // The button "Follow live" fits: running or starts within an hour, not followed yet
  canFollow: boolean;
  // Further upcoming matches for the large widget
  more: WidgetNextMatch[];
  // The debug simulation "Test live", not a real match
  test: boolean;
};

export type NextMatchView =
  // The match is running right now (according to the schedule, score or time)
  | ({ kind: 'live' } & NextMatchLive)
  | ({ kind: 'scheduled' } & NextMatchLive)
  | { kind: 'none' }
  | { kind: 'noClub' }
  | { kind: 'notLoaded' };

/**
 * The entry of the simulation if the widget should show it: it is still followed, or its end is less than ten
 * minutes ago.
 */
function getActiveSimMatch(env: WidgetEnv) {
  const sim = env.snapshot.simMatch;

  if (!sim || sim.score === undefined) return null;

  if (sim.finished) return sim.scoreAt !== undefined && env.now - sim.scoreAt <= SIM_WIDGET_KEEP_MS ? sim : null;

  return sim.meetingId && env.followedIds.includes(sim.meetingId) ? sim : null;
}

/** What the "Next match" widget shows. A match long past counts as none. */
export function getNextMatchView(env: WidgetEnv, options: { withTest?: boolean } = {}): NextMatchView {
  const { snapshot, now, followedIds } = env;

  // The simulation takes precedence as long as it runs and until ten minutes after its end. Also without a
  // club. Only the "Next match" widget shows it, the combo stays with real matches.
  const sim = options.withTest === false ? null : getActiveSimMatch(env);

  if (sim) {
    return {
      kind: 'live',
      match: sim,
      startMs: null,
      score: sim.score,
      scoreAt: sim.scoreAt,
      finished: Boolean(sim.finished),
      followed: !sim.finished,
      canFollow: false,
      more: [],
      test: true,
    };
  }

  if (snapshot.hasClub === false) return { kind: 'noClub' };

  const first = snapshot.nextMatch;

  if (first === undefined) return { kind: 'notLoaded' };
  if (first === null) return { kind: 'none' };

  // The list starts with the entry of nextMatch. If it has expired, the next one moves up.
  const candidates = snapshot.nextMatches && snapshot.nextMatches.length > 0 ? [first, ...snapshot.nextMatches.slice(1)] : [first];
  const index = candidates.findIndex((candidate) => {
    const end = getNextMatchEndMs(candidate);

    return end === null || now <= end;
  });

  if (index < 0) return { kind: 'none' };

  const match = candidates[index];
  const start = getNextMatchStartMs(match);
  const hasTime = Boolean(match.time);

  const running = match.status === 'live' || (start !== null && now >= start && hasTime);
  const followed = Boolean(match.meetingId && followedIds.includes(match.meetingId));
  // A score only counts while it is followed. A final score stays afterwards.
  const finished = Boolean(match.finished && match.score !== undefined);
  const showScore = match.score !== undefined && (followed || finished);
  const canFollow =
    Boolean(match.meetingId) && !followed && !finished && (running || (start !== null && start - now <= FOLLOW_BEFORE_START_MS));

  const more = candidates
    .slice(index + 1)
    .filter((candidate) => {
      const candidateStart = getNextMatchStartMs(candidate);

      return candidateStart === null || candidateStart >= now;
    })
    .slice(0, MORE_MATCHES);

  const live: NextMatchLive = {
    match,
    startMs: start,
    score: showScore ? match.score : undefined,
    scoreAt: showScore ? match.scoreAt : undefined,
    finished,
    followed,
    canFollow,
    more,
    test: false,
  };

  return { kind: running ? 'live' : 'scheduled', ...live };
}
