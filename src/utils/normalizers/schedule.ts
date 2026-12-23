import type { ScheduleMatch, ScheduleMatchStatus } from '../../types/tttracker';
import { splitLocalDateTime } from '../dates';
import { obj, type AnyRecord, firstString, compactJoin } from './values';

function isFreeMatch(homeTeam?: string, awayTeam?: string) {
  const text = `${homeTeam ?? ''} ${awayTeam ?? ''}`.toLowerCase();
  return text.includes('spielfrei');
}

// `state` is authoritative. Planned matches come with matches_won/matches_lost "0"/"0", so an existing result
// does not mean it was played.
export function mapScheduleStatus(
    state: unknown,
    live: unknown,
    homeTeam?: string,
    awayTeam?: string,
    homeScore?: string,
    awayScore?: string,
): ScheduleMatchStatus {
  const normalized = String(state ?? '').trim().toLowerCase();

  if (isFreeMatch(homeTeam, awayTeam) || normalized.includes('spielfrei')) return 'free';
  if (live === true || normalized === 'live' || normalized === 'running') return 'live';

  if (['done', 'completed', 'complete', 'finished', 'beendet', 'gespielt'].includes(normalized)) return 'completed';
  if (['scheduled', 'open', 'planned', 'geplant'].includes(normalized)) return 'scheduled';
  if (['postponed', 'cancelled', 'canceled', 'verlegt', 'abgesagt'].includes(normalized)) return 'postponed';

  // Without a known status only a real result counts, 0:0 is the placeholder of planned matches.
  const home = Number(homeScore);
  const away = Number(awayScore);
  if (Number.isFinite(home) && Number.isFinite(away) && home + away > 0) return 'completed';

  return 'scheduled';
}

function flattenScheduleMeetings(response: unknown) {
  const root = obj(response);
  const outerData = obj(root.data);
  const innerData = obj(outerData.data);

  const meetingsValue =
      innerData.meetings ??
      outerData.meetings ??
      root.meetings;

  if (!Array.isArray(meetingsValue)) return [];

  const meetings: AnyRecord[] = [];

  meetingsValue.forEach((block) => {
    if (Array.isArray(block)) {
      block.forEach((item) => meetings.push(obj(item)));
      return;
    }

    const blockObject = obj(block);

    Object.values(blockObject).forEach((value) => {
      if (Array.isArray(value)) {
        value.forEach((item) => meetings.push(obj(item)));
      } else if (value && typeof value === 'object') {
        meetings.push(obj(value));
      }
    });
  });

  return meetings;
}

export function normalizeSchedule(response: unknown): ScheduleMatch[] {
  return flattenScheduleMeetings(response).map((meeting, index) => {
    const location = obj(meeting.location);

    const homeTeam = firstString(meeting.team_home, meeting.homeTeam, meeting.teamHome, meeting.home) ?? 'Heim';
    const awayTeam = firstString(meeting.team_away, meeting.awayTeam, meeting.teamAway, meeting.away) ?? 'Gast';

    const rawDate = firstString(meeting.date, meeting.start_date, meeting.startDate);
    const rawEndDate = firstString(meeting.end_date, meeting.endDate);

    const start = splitLocalDateTime(rawDate);
    const homeScore = firstString(meeting.matches_won, meeting.homeScore, meeting.score_home);
    const awayScore = firstString(meeting.matches_lost, meeting.awayScore, meeting.score_away);

    const venue = compactJoin([
      firstString(location.label),
      firstString(location.street),
      compactJoin([firstString(location.zip), firstString(location.city)], ' '),
    ]);

    return {
      id: firstString(meeting.meeting_id, meeting.meetingId, meeting.id, `${index}`),
      date: start.date,
      time: start.time,
      endTime: splitLocalDateTime(rawEndDate).time,
      homeTeam,
      awayTeam,
      homeTeamId: firstString(meeting.team_home_id, meeting.homeTeamId),
      awayTeamId: firstString(meeting.team_away_id, meeting.awayTeamId),
      homeClubId: firstString(meeting.team_home_club_id, meeting.homeClubId),
      awayClubId: firstString(meeting.team_away_club_id, meeting.awayClubId),
      homeScore,
      awayScore,
      venue: venue || undefined,
      city: firstString(location.city),
      street: firstString(location.street),
      zip: firstString(location.zip),
      roundName: firstString(meeting.round_name, meeting.roundName),
      roundType: firstString(meeting.round_type, meeting.roundType),
      meetingNumber: firstString(meeting.meeting_number, meeting.meetingNumber),
      leagueName: firstString(meeting.league_name, meeting.leagueName),
      leagueShortName: firstString(meeting.league_short_name, meeting.leagueShortName),
      association: firstString(meeting.league_org_short_name, meeting.association),
      confirmed: typeof meeting.is_confirmed === 'boolean' ? meeting.is_confirmed : undefined,
      complete: typeof meeting.is_meeting_complete === 'boolean' ? meeting.is_meeting_complete : undefined,
      // nu_score_live_enabled only means the match is recorded via nuScore, not that it is running right now.
      live: meeting.live === true,
      pdfUrl: firstString(meeting.pdf_url, meeting.pdfUrl),
      status: mapScheduleStatus(meeting.state, meeting.live, homeTeam, awayTeam, homeScore, awayScore),
    };
  });
}

export function matchStatusLabel(status: ScheduleMatchStatus) {
  switch (status) {
    case 'completed':
      return 'Beendet';
    case 'live':
      return 'Live';
    case 'free':
      return 'Spielfrei';
    case 'postponed':
      return 'Verlegt';
    case 'scheduled':
    default:
      return 'Geplant';
  }
}
