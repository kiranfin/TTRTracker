import { TEAM_HOME_KEYS, TEAM_AWAY_KEYS, MEETING_ID_KEYS, MEETING_DATE_KEYS, collectClubMeetings, pickDeepString, extractTimeFromDateValue } from '@/src/utils/normalizers/clubMeetings';
import { splitLocalDateTime } from '@/src/utils/dates';
import { mapScheduleStatus, normalizeSchedule } from '@/src/utils/normalizers';
import type { RichObject, HomeClubMatch } from '../types';
import { dedupeSchedule, formatMeetingVenue } from './matches';

export function normalizeHomeClubSchedule(response: unknown) {
  const customMatches = normalizeClubScheduleResponse(response);
  const fallbackMatches = (normalizeSchedule(response) as HomeClubMatch[]).map((match) => ({
    ...match,
  }));

  return dedupeSchedule([...customMatches, ...fallbackMatches]);
}

export function normalizeClubScheduleResponse(response: unknown) {
  const meetings = collectClubMeetings(response);

  return meetings
      .map((meeting, index) => normalizeClubScheduleMeeting(meeting, index))
      .filter((match): match is HomeClubMatch => Boolean(match));
}

export function normalizeClubScheduleMeeting(value: unknown, index: number): HomeClubMatch | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const raw = value as RichObject;

  const homeTeam = pickDeepString(raw, TEAM_HOME_KEYS) ?? 'Heim';
  const awayTeam = pickDeepString(raw, TEAM_AWAY_KEYS) ?? 'Gast';
  const id = pickDeepString(raw, MEETING_ID_KEYS);
  // UTC-Zeitstempel in lokales Datum und lokale Uhrzeit umrechnen
  const start = splitLocalDateTime(pickDeepString(raw, MEETING_DATE_KEYS));
  const date = start.date;

  const time =
      pickDeepString(raw, ['time', 'start_time_label', 'startTimeLabel']) ??
      start.time ??
      extractTimeFromDateValue(date);

  const homeScore = pickDeepString(raw, [
    'matches_won',
    'matchesWon',
    'home_score',
    'homeScore',
    'score_home',
    'scoreHome',
    'sets_home',
  ]);

  const awayScore = pickDeepString(raw, [
    'matches_lost',
    'matchesLost',
    'away_score',
    'awayScore',
    'score_away',
    'scoreAway',
    'sets_away',
  ]);

  const leagueName = pickDeepString(raw, [
    'league_name',
    'leagueName',
    'league',
    'group_name',
    'groupName',
    'class_name',
    'className',
  ]);

  const roundName = pickDeepString(raw, [
    'round_name',
    'roundName',
    'round',
    'game_day',
    'gameDay',
    'match_day',
    'matchDay',
  ]);

  const meetingNumber = pickDeepString(raw, [
    'meeting_number',
    'meetingNumber',
    'match_number',
    'matchNumber',
    'number',
  ]);

  // Original date if myTischtennis delivers it. If it differs from the date, the match was rescheduled.
  const originalDate = splitLocalDateTime(pickDeepString(raw, ['original_date', 'originalDate'])).date;

  const rawStatus = pickDeepString(raw, ['state', 'status', 'meeting_state', 'meetingState']);
  const status = mapScheduleStatus(rawStatus, raw.live, homeTeam, awayTeam, homeScore, awayScore);

  return {
    id: id ?? `${date ?? 'no-date'}-${homeTeam}-${awayTeam}-${index}`,
    date,
    time,
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
    status,
    leagueName,
    roundName,
    meetingNumber,
    homeTeamId: pickDeepString(raw, ['team_home_id', 'homeTeamId']),
    awayTeamId: pickDeepString(raw, ['team_away_id', 'team_guest_id', 'awayTeamId']),
    homeClubId: pickDeepString(raw, ['team_home_club_id', 'homeClubId']),
    awayClubId: pickDeepString(raw, ['team_away_club_id', 'awayClubId']),
    association: pickDeepString(raw, ['league_org_short_name', 'association']),
    venue: formatMeetingVenue(raw.location),
    originalDate,
    moved: raw.is_letter_v === true || (originalDate !== undefined && date !== undefined && originalDate !== date),
  } as HomeClubMatch;
}
