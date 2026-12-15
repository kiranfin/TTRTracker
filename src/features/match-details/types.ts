import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { PostalAddress } from '@/src/utils/links';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export type RawPlayer = {
  firstname?: string | null;
  lastname?: string | null;
  player_id?: string | null;
  person_id?: string | null;
  player_fed_nickname?: string | null;
};

export type RawMeetingMatch = {
  match_uuid?: string | null;
  match_name?: string | null;
  game_type?: string | null;

  sets_home?: number | string | null;
  sets_guest?: number | string | null;
  games_home?: number | string | null;
  games_guest?: number | string | null;
  matches_home?: number | string | null;
  matches_guest?: number | string | null;

  set1_home?: number | string | null;
  set1_guest?: number | string | null;
  set2_home?: number | string | null;
  set2_guest?: number | string | null;
  set3_home?: number | string | null;
  set3_guest?: number | string | null;
  set4_home?: number | string | null;
  set4_guest?: number | string | null;
  set5_home?: number | string | null;
  set5_guest?: number | string | null;

  mm_player11?: RawPlayer | null;
  mm_player12?: RawPlayer | null;
  mm_player21?: RawPlayer | null;
  mm_player22?: RawPlayer | null;

  home_wo?: boolean | null;
  guest_wo?: boolean | null;
};

export type MeetingClub = {
  organization?: string;
  clubNumber?: string;
  logoUrl?: string;
};

export type MeetingDetails = {
  live?: boolean | null;
  is_completed?: boolean | null;
  is_meeting_complete?: boolean | null;
  results_available?: boolean | null;

  team_home?: string | null;
  team_guest?: string | null;
  // Teams and league of the meeting, so the team pages can be linked even without a league context in the route
  team_home_id?: string | number | null;
  team_guest_id?: string | number | null;
  group_id?: string | number | null;
  season_nickname?: string | null;

  // Club behind the team: logo id, club number and URI with federation (".../federations/TTBW/clubs/2055064")
  home_image_url?: string | null;
  guest_image_url?: string | null;
  team_home_club_nr?: string | null;
  team_guest_club_nr?: string | null;
  team_home_club_uri?: string | null;
  team_guest_club_uri?: string | null;
  fed_nickname?: string | null;
  // Federation of the club (not of the league), present in the website variant of the report
  team_home_club_fed_nickname?: string | null;
  team_guest_club_fed_nickname?: string | null;

  matches_home?: number | string | null;
  matches_guest?: number | string | null;
  sets_home?: number | string | null;
  sets_guest?: number | string | null;
  games_home?: number | string | null;
  games_guest?: number | string | null;

  meeting_id?: number | string | null;
  meeting_number?: number | string | null;
  start_date?: string | null;
  scheduled?: string | null;
  group_name?: string | null;
  play_mode?: string | null;

  location?: {
    label?: string | null;
    city?: string | null;
    street?: string | null;
    zip?: string | null;
  } | null;

  match?: RawMeetingMatch[] | null;
};

// Player of a match. nuid only for real players (person_id "NU…"), not for home, guest or walkover.
// name is the display text (shortened in doubles), fullName the full name for the profile.
export type MatchPlayer = {
  name: string;
  fullName?: string;
  nuid?: string;
};

// Venue with display text and address (for maps and routes)
export type MatchLocation = {
  text: string;
  address: PostalAddress;
};

export type MatchRow = {
  id: string;
  name: string;
  type: 'single' | 'double' | 'other';
  // Players per side: one full name in singles, two shortened names in doubles ("M. Mustermann")
  homePlayers: MatchPlayer[];
  awayPlayers: MatchPlayer[];
  result: string;
  sets: string[];
  winner: 'home' | 'guest' | null;
};

// Row with the score of the meeting after this match (doubles first, then singles)
export type MatchRowWithScore = MatchRow & {
  runningScore: string;
};

// Target of a tap on one side of the meeting: the team page, else (without team id) the club page
export type MatchSideLink =
  | ({ kind: 'team' } & TeamLinkContext)
  | { kind: 'club'; organization: string; clubNumber: string; title: string };

// Optional context from the route that lets the teams be linked
export type TeamLinkContext = {
  teamId: string;
  teamName: string;
  leagueTitle?: string;
  association: string;
  groupId: string;
  season?: string;
  leagueSlug?: string;
  // Club of the team, for the logo on the team page
  club?: MeetingClub;
};
