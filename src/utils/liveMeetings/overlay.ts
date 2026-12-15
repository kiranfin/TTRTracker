import type { MeetingDetails, RawPlayer } from '@/src/features/match-details/types';
import { asRecord, toNumber, unwrapMeetingResponse } from '@/src/features/match-details/utils';
import type { MeetingScore, MeetingScoreGame, MeetingScoreMeta, MeetingScoreResponse } from '@/src/types/tttracker';
import type { LiveMatchLike, LiveOverlay } from './types';

// 0:0 is the placeholder of a meeting that has not started yet (like on the detail page).
function toOverlay(state: { live: boolean; completed: boolean; home?: number; guest?: number }): LiveOverlay | null {
  const { home, guest } = state;
  const hasScore = home !== undefined && guest !== undefined;
  const started = state.live || (hasScore && home + guest > 0);

  if (!state.completed && !started) return null;

  return {
    status: state.completed ? 'completed' : 'live',
    homeScore: hasScore ? String(home) : undefined,
    awayScore: hasScore ? String(guest) : undefined,
  };
}

/**
 * Score from the match report, null if the meeting has not started yet (then the schedule stays
 * authoritative).
 */
export function meetingToOverlay(meeting: MeetingDetails): LiveOverlay | null {
  return toOverlay({
    live: Boolean(meeting.live),
    completed: Boolean(meeting.is_completed || meeting.is_meeting_complete),
    home: toNumber(meeting.matches_home),
    guest: toNumber(meeting.matches_guest),
  });
}

/** Like meetingToOverlay, but from the slim score of the backend. */
export function scoreToOverlay(score: MeetingScore | null | undefined): LiveOverlay | null {
  if (!score) return null;

  return toOverlay({
    live: score.live,
    completed: Boolean(score.is_completed || score.is_meeting_complete),
    home: score.matches_home ?? undefined,
    guest: score.matches_guest ?? undefined,
  });
}

export function responseToOverlay(response: unknown): LiveOverlay | null {
  const meeting = unwrapMeetingResponse(response);

  return meeting ? meetingToOverlay(meeting) : null;
}

// A match counts as decided after three won sets if myTischtennis records no win (like in the backend).
const SETS_TO_WIN = 3;

function lastNames(...players: (RawPlayer | null | undefined)[]) {
  return players.flatMap((player) => {
    const lastname = asRecord(player)?.lastname;

    return typeof lastname === 'string' && lastname.trim() ? [lastname.trim()] : [];
  });
}

function gameWinner(
    pointsHome: number | undefined,
    pointsGuest: number | undefined,
    home: number | undefined,
    guest: number | undefined,
): 'home' | 'guest' | null {
  if (pointsHome !== undefined && pointsGuest !== undefined && pointsHome !== pointsGuest) {
    return pointsHome > pointsGuest ? 'home' : 'guest';
  }

  if (home !== undefined && guest !== undefined && home !== guest) {
    if (home >= SETS_TO_WIN) return 'home';
    if (guest >= SETS_TO_WIN) return 'guest';
  }

  return null;
}

function textOrNull(value: unknown) {
  if (typeof value === 'string') return value.trim() || null;

  return typeof value === 'number' ? String(value) : null;
}

/**
 * Brings the full match report into the shape of the slim score (for a backend without /score).
 * Same rules as in the backend so both ways give the same result.
 */
export function liveToScore(response: unknown): MeetingScoreResponse {
  const meeting = unwrapMeetingResponse(response);
  const meta = asRecord(asRecord(response)?.meta) as MeetingScoreMeta | null;

  if (!meeting) return { data: null, meta: meta ?? undefined };

  const games = (meeting.match ?? []).map((game): MeetingScoreGame => {
    const home = toNumber(game.sets_home);
    const guest = toNumber(game.sets_guest);

    return {
      name: textOrNull(game.match_name),
      type: textOrNull(game.game_type),
      home: home ?? null,
      guest: guest ?? null,
      winner: gameWinner(toNumber(game.matches_home), toNumber(game.matches_guest), home, guest),
      home_players: lastNames(game.mm_player11, game.mm_player12),
      guest_players: lastNames(game.mm_player21, game.mm_player22),
    };
  });

  return {
    data: {
      live: meeting.live === true,
      is_completed: meeting.is_completed === true,
      is_meeting_complete: meeting.is_meeting_complete === true,
      scheduled: textOrNull(meeting.scheduled),
      start_date: textOrNull(meeting.start_date),
      team_home: textOrNull(meeting.team_home),
      team_guest: textOrNull(meeting.team_guest),
      team_home_id: textOrNull(meeting.team_home_id),
      team_guest_id: textOrNull(meeting.team_guest_id),
      matches_home: toNumber(meeting.matches_home) ?? null,
      matches_guest: toNumber(meeting.matches_guest) ?? null,
      sets_home: toNumber(meeting.sets_home) ?? null,
      sets_guest: toNumber(meeting.sets_guest) ?? null,
      games,
      gamesTotal: games.length,
    },
    meta: meta ?? undefined,
  };
}

export function isSameOverlay(left?: LiveOverlay, right?: LiveOverlay) {
  return left?.status === right?.status && left?.homeScore === right?.homeScore && left?.awayScore === right?.awayScore;
}

/** Puts the live score over a schedule entry. Finished and free meetings stay unchanged. */
export function applyOverlay<T extends LiveMatchLike>(match: T, overlay: LiveOverlay | undefined): T {
  if (!overlay || (match.status !== 'scheduled' && match.status !== 'live')) return match;

  return {
    ...match,
    status: overlay.status,
    homeScore: overlay.homeScore ?? match.homeScore,
    awayScore: overlay.awayScore ?? match.awayScore,
  };
}
