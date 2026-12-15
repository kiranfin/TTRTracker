import { normalizeTeamKey } from '@/src/utils/teamKey';
import { getCurrentBackendSeason, getDefaultSeasonDateRange } from '@/src/utils/dates';
import type { HomeClubMatch } from '@/src/features/home/types';
import { formatPersonName, getTtrSeries, getWinRatePercent, isUpcomingClubMatch, parseOptionalNumber } from '@/src/features/home/utils';
import { getEventMeetingId, getEventWinLoss, getTtrDeltaSince, parseDateTimestamp } from '@/src/features/player-details/utils';

import type { NormalizedPlayerTtrHistory, NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getTeamShortName } from '@/src/utils/initials';

import { type WidgetSeason, type WidgetSnapshot, type WidgetRecentMatch, type WidgetNextMatch } from './types';


const SERIES_LENGTH = 20;

// The large TTR widget (4x4) shows four matches
const RECENT_COUNT = 4;

const TEAM_SEPARATOR = /\s+(?:-|:|gegen|vs\.?)\s+/i;

/**
 * The opponent from a label like "TTV Heim - SV Gast": the side that is not the own club. Without a clear
 * match undefined, then the widget shows the label itself.
 */
export function getOpponentName(label: string, ownClub?: string) {
  const parts = label.split(TEAM_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  const own = normalizeTeamKey(ownClub ?? '');

  if (parts.length !== 2 || own.length < 3) return undefined;

  const isOwn = parts.map((part) => normalizeTeamKey(part).includes(own) || own.includes(normalizeTeamKey(part)));

  if (isOwn[0] === isOwn[1]) return undefined;

  return isOwn[0] ? parts[1] : parts[0];
}

// Up to this many singles the dots in the widget show
const SEASON_LAST_COUNT = 10;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// Won and lost singles of a date, in the order of the list. If the list does not know all singles but the
// balance does, the balance takes precedence (order then: wins first).
function getEventResults(event: NormalizedTtrHistoryEvent): ('w' | 'l')[] {
  const listed = event.matches.flatMap((match): ('w' | 'l')[] => {
    if (!isFiniteNumber(match.ownSets) || !isFiniteNumber(match.otherSets) || match.ownSets === match.otherSets) return [];

    return [match.ownSets > match.otherSets ? 'w' : 'l'];
  });
  const record = getEventWinLoss(event);

  if (listed.length === record.won + record.lost) return listed;

  return [...Array<'w'>(record.won).fill('w'), ...Array<'l'>(record.lost).fill('l')];
}

/** Balance of the singles of the current season. Without matches in this season zero wins, zero losses. */
export function buildSeason(events: NormalizedTtrHistoryEvent[], ttr: number | undefined): WidgetSeason {
  const season = getCurrentBackendSeason();
  const years = season.match(/^(\d{2})--(\d{2})$/);
  const startMs = parseDateTimestamp(getDefaultSeasonDateRange(season).dateStart);

  const inSeason = events
    .map((event) => ({ event, at: parseDateTimestamp(event.date) }))
    .filter((entry): entry is { event: NormalizedTtrHistoryEvent; at: number } => entry.at !== undefined && startMs !== undefined && entry.at >= startMs)
    .sort((left, right) => left.at - right.at)
    .map((entry) => entry.event);

  const results = inSeason.flatMap(getEventResults);
  const wins = results.filter((result) => result === 'w').length;

  // Serie: wie viele gleiche Ergebnisse stehen am Ende
  const lastKind = results[results.length - 1];
  let count = 0;

  while (lastKind && count < results.length && results[results.length - 1 - count] === lastKind) count += 1;

  // Value at the start of the season: the value before the first date, otherwise today's minus all changes
  // since then
  let startTtr: number | undefined;
  const first = inSeason[0];

  if (first && isFiniteNumber(first.ttrBefore)) {
    startTtr = first.ttrBefore;
  } else if (ttr !== undefined) {
    const change = inSeason.reduce((sum, event) => {
      if (isFiniteNumber(event.delta)) return sum + event.delta;

      return isFiniteNumber(event.ttrBefore) && isFiniteNumber(event.ttrAfter) ? sum + (event.ttrAfter - event.ttrBefore) : sum;
    }, 0);

    startTtr = ttr - change;
  }

  return {
    wins,
    losses: results.length - wins,
    last: results.slice(-SEASON_LAST_COUNT),
    streak: lastKind ? { kind: lastKind, count } : undefined,
    startTtr,
    delta: ttr !== undefined && startTtr !== undefined ? ttr - startTtr : undefined,
    label: years ? `20${years[1]}/${years[2]}` : '',
  };
}

/** The values of the player from the history (or the public value). */
export function buildMePatch(
  history: NormalizedPlayerTtrHistory,
  apiData: Record<string, unknown> | null,
  options: { source: 'history' | 'public'; asOf: number },
): Partial<WidgetSnapshot> {
  const events = history.events ?? [];

  const recent = [...events]
    .reverse()
    .slice(0, RECENT_COUNT)
    .map((event): WidgetRecentMatch => {
      const record = getEventWinLoss(event);

      const label = event.meetingLabel ?? event.title;

      return {
        date: event.date,
        label,
        opponent: getOpponentName(label, history.clubName),
        league: event.leagueName,
        record: record.won + record.lost > 0 ? `${record.won}:${record.lost}` : undefined,
        delta: event.delta,
        meetingId: getEventMeetingId(event),
      };
    });

  const ttr = parseOptionalNumber(history.ttr) ?? parseOptionalNumber(apiData?.ttr);

  return {
    nuid: history.nuid,
    name: formatPersonName(history.personName) || undefined,
    ttr,
    qttr: parseOptionalNumber(history.qttr) ?? parseOptionalNumber(apiData?.qttr),
    maxTtr: parseOptionalNumber(history.maxTtr) ?? parseOptionalNumber(apiData?.maxTtr),
    winRate: getWinRatePercent(events),
    delta30: getTtrDeltaSince(events, 30),
    series: getTtrSeries(events).slice(-SERIES_LENGTH),
    recent,
    // Without the history (only the public value) there are no season values
    season: options.source === 'history' ? buildSeason(events, ttr) : undefined,
    source: options.source,
    needsLogin: false,
    meAt: options.asOf,
  };
}

// "2026-11-13" + "19:30" as a time in local time, null without a date
export function getNextMatchStartMs(match: Pick<WidgetNextMatch, 'date' | 'time'>) {
  const date = match.date?.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!date) return null;

  const time = match.time?.match(/^(\d{1,2}):(\d{2})/);

  return new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), time ? Number(time[1]) : 0, time ? Number(time[2]) : 0).getTime();
}

const HOUR_MS = 60 * 60 * 1000;

// For this long after the start a match still counts as running, afterwards the entry is outdated.
const MATCH_RUNNING_MS = 5 * HOUR_MS;

// A finished match stays with its final score until the next morning.
const FINISHED_UNTIL_HOUR = 6;

/**
 * Until when the entry applies: a finished match until the next morning, otherwise until long after the
 * start. Null without a date.
 */
export function getNextMatchEndMs(match: Pick<WidgetNextMatch, 'date' | 'time' | 'finished' | 'score'>) {
  const start = getNextMatchStartMs(match);

  if (start === null) return null;

  if (match.finished && match.score !== undefined) {
    const day = new Date(start);

    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, FINISHED_UNTIL_HOUR).getTime();
  }

  // Without a time the match runs "all day", with a time from the start to the end of the window.
  return match.time ? start + MATCH_RUNNING_MS : start + 24 * HOUR_MS;
}

function startOf(match: HomeClubMatch) {
  return getNextMatchStartMs(match) ?? Number.MAX_SAFE_INTEGER;
}

/** The entry in the widget for a schedule entry. Places are added later (writers.ts), they need storage. */
export function toWidgetNextMatch(next: HomeClubMatch, clubId?: string): WidgetNextMatch {
  return {
    meetingId: next.id,
    date: next.date,
    time: next.time?.slice(0, 5),
    home: next.homeTeam,
    away: next.awayTeam,
    homeShort: getTeamShortName(next.homeTeam),
    awayShort: getTeamShortName(next.awayTeam),
    league: next.leagueName,
    isHome: clubId && next.homeClubId ? next.homeClubId === clubId : undefined,
    venue: next.venue,
    status: next.status === 'live' ? 'live' : 'scheduled',
  };
}

/**
 * The next matches of the club, the next first. If the user has chosen teams in the settings, only their
 * matches count (like with the reminders), otherwise all of the club. A running match takes precedence.
 */
export function pickNextMatches(matches: HomeClubMatch[], teamIds: string[], clubId: string | undefined, limit: number) {
  const upcoming = matches.filter(isUpcomingClubMatch);
  const selected =
    teamIds.length > 0
      ? upcoming.filter((match) => (match.homeTeamId && teamIds.includes(match.homeTeamId)) || (match.awayTeamId && teamIds.includes(match.awayTeamId)))
      : upcoming;

  return [...selected]
    .sort((left, right) => {
      const leftLive = left.status === 'live' ? 0 : 1;
      const rightLive = right.status === 'live' ? 0 : 1;

      return leftLive - rightLive || startOf(left) - startOf(right);
    })
    .slice(0, limit)
    .map((match) => toWidgetNextMatch(match, clubId));
}
