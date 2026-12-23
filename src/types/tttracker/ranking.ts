import type { ResponseMeta } from '../../utils/staleness';
import { type PlayerRanks } from './ttr';

export type AndroGender = 'all' | 'male' | 'female';

// A row of the Andro ranking (player, club and places like in the club list).
export type AndroRankingEntry = {
  person_id?: string | null;
  full_name?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  ttr?: number | string | null;
  qttr?: number | string | null;
  position?: number | string | null;
  national_rank?: number | string | null;
  german_sex_rank?: number | string | null;
  global_rank?: number | string | null;
  club_rank?: number | string | null;
  gender?: string | null;
  club_name?: string | null;
  club_nr?: string | null;
  association?: string | null;
};

export type AndroAssociation = { name: string; pattern: string };

export type AndroRankingPageResponse = {
  data: {
    entries: AndroRankingEntry[];
    page: number;
    pageSize: number;
    pages: number;
    total: number;
    associations: AndroAssociation[];
  };
  meta?: ResponseMeta;
};

export type AndroPlacementRow = {
  // Place in the ranking of the filter (Germany overall or by gender).
  rank: number | null;
  is_self: boolean;
  entry: AndroRankingEntry;
};

export type AndroPlacementResponse = {
  data: {
    found: boolean;
    gender: AndroGender;
    in_filter: boolean;
    ttr: number | null;
    rank: number | null;
    ranks: PlayerRanks | null;
    club: { organization: string; clubNumber: string; clubName: string } | null;
    rows: AndroPlacementRow[];
    // The place is behind the 300 rows myTT shows without login: only the own row is known.
    beyond_limit: boolean;
  };
  meta?: ResponseMeta;
};
