import type { ResponseMeta } from '../../utils/staleness';

export type ScheduleMatchStatus = 'scheduled' | 'completed' | 'postponed' | 'free' | 'live';

export type ScheduleMatch = {
  id?: string;
  date?: string;
  time?: string;
  endTime?: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamId?: string;
  awayTeamId?: string;
  homeClubId?: string;
  awayClubId?: string;
  homeScore?: string;
  awayScore?: string;
  venue?: string;
  city?: string;
  street?: string;
  zip?: string;
  roundName?: string;
  roundType?: string;
  meetingNumber?: string;
  leagueName?: string;
  leagueShortName?: string;
  association?: string;
  confirmed?: boolean;
  complete?: boolean;
  live?: boolean;
  pdfUrl?: string;
  // Original date if myTischtennis delivers it.
  originalDate?: string;
  // The match was rescheduled (flag "V" at myTischtennis or a different date than the original).
  moved?: boolean;
  status: ScheduleMatchStatus;
};

export type MeetingMatchLine = {
  id: string;
  type: 'single' | 'double' | 'other';
  homePlayer: string;
  awayPlayer: string;
  result: string;
  sets: string[];
};

// A match (single or double) in the slim score. home and guest are the won sets.
export type MeetingScoreGame = {
  name: string | null;
  type: string | null;
  home: number | null;
  guest: number | null;
  winner: 'home' | 'guest' | null;
  // Last names only
  home_players: string[];
  guest_players: string[];
};

// Response of GET /api/meetings/:id/score (from the same cache entry as the full match report).
export type MeetingScore = {
  live: boolean;
  is_completed: boolean;
  is_meeting_complete: boolean;
  scheduled: string | null;
  start_date: string | null;
  team_home: string | null;
  team_guest: string | null;
  team_home_id: string | null;
  team_guest_id: string | null;
  matches_home: number | null;
  matches_guest: number | null;
  sets_home: number | null;
  sets_guest: number | null;
  games: MeetingScoreGame[];
  gamesTotal: number;
};

// cacheTtlMs: for this long the backend keeps the score fresh (from fetchedAt). The app plans the next fetch
// from it.
export type MeetingScoreMeta = ResponseMeta & { cacheTtlMs?: number };

export type MeetingScoreResponse = {
  data: MeetingScore | null;
  meta?: MeetingScoreMeta;
};
