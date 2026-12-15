import type { ResponseMeta } from '../../utils/staleness';

export type PlayerTtrResponse = {
  data: {
    nuid: string;
    available: boolean;
    ttr: number | null;
    error?: unknown | null;
  };
  meta?: ResponseMeta;
  // The raw myTischtennis response, only right after the fetch on the device (for the snapshot upload).
  // Never stored.
  raw?: unknown;
};

export type PlayerRatingSource = 'public' | 'estimated' | 'official';

export type PlayerRating = {
  value: number;
  source: PlayerRatingSource;
  asOf: string;
};

export type PlayerRatingResponse = {
  data: {
    nuid: string;
    available: boolean;
    rating: PlayerRating | null;
    club?: { organization: string; clubNumber: string; clubName: string } | null;
    // Places from the same club row as the TTR. Missing with older backends.
    ranks?: PlayerRanks | null;
  };
  meta?: ResponseMeta;
};

// Places of a player in the rankings (Andro). gender: "m" or "w", the ranking of germanyGender.
export type PlayerRanks = {
  gender: string | null;
  world: number | null;
  germany: number | null;
  germanyGender: number | null;
  club: number | null;
  // Players in the club list, for "place 3 of 41".
  clubSize: number;
};

export type EstimatedTtrEvent = {
  meetingId: string;
  date: string | null;
  teamHome: string | null;
  teamGuest: string | null;
  won: boolean;
  setsOwn: number;
  setsOther: number;
  opponentName: string;
  opponentTtr: number;
  ttrBefore: number;
  ttrAfter: number;
  delta: number;
};

export type PlayerTtrEstimate = {
  nuid: string;
  available: boolean;
  publicRating: PlayerRating | null;
  rating: PlayerRating | null;
  // Oldest single first.
  events: EstimatedTtrEvent[];
  coverage: {
    meetingsTotal: number;
    meetingsScanned: number;
    singlesFound: number;
    singlesRated: number;
    singlesUnrated: number;
    truncated: boolean;
    // Reports or singles the backend has not evaluated yet. The next call continues computing.
    pending?: number;
  };
  assumptions: { k: number; lagDays: number };
};

export type PlayerTtrEstimateResponse = {
  data: PlayerTtrEstimate;
  meta?: ResponseMeta;
};

export type PlayerTtrHistoryResponse = {
  data: {
    nuid: string;
    available: boolean;
    ttr: number | null;
    qttr: number | null;
    qttrDate?: string | null;
    maxTtr: number | null;
    ttrDate: string | null;
    maxTtrDate: string | null;
    clubName: string | null;
    personName: string | null;
    events: unknown[];
    error?: unknown | null;
  };
  meta?: ResponseMeta;
  // The raw myTischtennis response, only right after the fetch on the device (for the snapshot upload).
  // Never stored.
  raw?: unknown;
};

// What someone shares with you: snapshot of the owner, with current TTR and/or history depending on the
// grant.
export type SharedPlayerResponse = {
  data: {
    nuid: string;
    owner: { username: string | null };
    scopes: string[];
    ttr?: PlayerTtrResponse['data'] & { fetchedAt: string };
    history?: PlayerTtrHistoryResponse['data'] & { fetchedAt: string };
  };
  meta?: ResponseMeta;
};

export type NormalizedTtrHistoryMatch = {
  id: string;
  ownPlayerName?: string;
  otherPlayerName?: string;
  // nuid of the opponent, only if the source delivers it
  otherPersonId?: string;
  ownTeamName?: string;
  otherTeamName?: string;
  ownSets?: number;
  otherSets?: number;
  otherTtr?: number;
  ownPoints?: number;
  otherPoints?: number;
  expectedResult?: string;
  scheduled?: string;
  setResults: string[];
  raw: unknown;
};

export type NormalizedTtrHistoryEvent = {
  id: string;
  title: string;
  leagueName?: string;
  meetingLabel?: string;
  date?: string;
  time?: string;
  type?: string;
  ttr?: number;
  ttrBefore?: number;
  ttrAfter?: number;
  qttr?: number;
  delta?: number;
  matchCount?: number;
  matchesWon?: string;
  matchesLost?: string;
  matches: NormalizedTtrHistoryMatch[];
  raw: unknown;
};

export type NormalizedPlayerTtrHistory = {
  nuid: string;
  available: boolean;
  ttr?: number;
  qttr?: number;
  maxTtr?: number;
  ttrDate?: string;
  maxTtrDate?: string;
  clubName?: string;
  personName?: string;
  events: NormalizedTtrHistoryEvent[];
};
