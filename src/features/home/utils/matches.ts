import { isRecord } from '@/src/utils/guards';
import { parseMatchDate, startOfDay } from '@/src/utils/dates';

import { normalizeTeamKey } from '@/src/utils/teamKey';


import type { HomeClubMatch } from '../types';
import { getTimeValue } from './dates';


import { pickString } from './values';



export function isUpcomingClubMatch(match: HomeClubMatch) {
  if (match.status !== 'scheduled' && match.status !== 'live') return false;

  const date = parseMatchDate(match.date);
  if (!date) return true;

  return date.getTime() >= startOfDay(new Date()).getTime();
}

export function compareMatchesOldestFirst(left: HomeClubMatch, right: HomeClubMatch) {
  return compareMatchesNewestFirst(right, left);
}

// Hall as "Name, street, ZIP city" from the location object of the meeting.
export function formatMeetingVenue(location: unknown) {
  if (!isRecord(location)) return undefined;

  const place = [pickString(location, ['zip']), pickString(location, ['city'])].filter(Boolean).join(' ');
  const venue = [pickString(location, ['label']), pickString(location, ['street']), place].filter(Boolean).join(', ');

  return venue || undefined;
}

// Only the status counts: planned matches also have a result (0:0).
export function isCompletedClubMatch(match: HomeClubMatch) {
  return match.status === 'completed';
}

export function dedupeSchedule(matches: HomeClubMatch[]) {
  const seen = new Set<string>();
  const result: HomeClubMatch[] = [];

  for (const match of matches) {
    const key = getScheduleMatchKey(match);

    if (seen.has(key)) continue;

    seen.add(key);
    result.push(match);
  }

  return result;
}

export function getScheduleMatchKey(match: HomeClubMatch) {
  return (
      [
        match.id,
        match.date,
        match.time,
        normalizeTeamKey(match.homeTeam),
        normalizeTeamKey(match.awayTeam),
        match.homeScore,
        match.awayScore,
      ]
          .filter((value) => value !== undefined && value !== null && value !== '')
          .join('|') || Math.random().toString(36)
  );
}

export function compareMatchesNewestFirst(left: HomeClubMatch, right: HomeClubMatch) {
  const leftDate = parseMatchDate(left.date)?.getTime() ?? 0;
  const rightDate = parseMatchDate(right.date)?.getTime() ?? 0;

  if (leftDate !== rightDate) return rightDate - leftDate;

  return getTimeValue(right.time) - getTimeValue(left.time);
}
