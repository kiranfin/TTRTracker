import type { ResponseMeta } from '../utils/staleness';

export type FavoriteType = 'player' | 'club' | 'league' | 'team';

export type FavoriteItem = {
  id: string;
  type: FavoriteType;
  title: string;
  subtitle?: string;
  createdAt: string;
  // TTR zum Zeitpunkt des Hinzufügens (nur Spieler)
  ttr?: number;
  params?: Record<string, string>;
};

export type HealthResponse = {
  ok: boolean;
  service?: string;
  timestamp?: string;
};

export type PlayerSearchResult = {
  id?: string;
  name?: string;
  clubName?: string;
  ttr?: number;
  ageGroup?: string;

  playerId?: string;
  personId?: string;
  person_id?: number | string;
  internal_id?: string;
  licence_club?: string;
  dttb_player_id?: string | number | null;

  firstname?: string;
  lastname?: string;
  firstName?: string;
  lastName?: string;
  club?: string;
  club_name?: string;
  organization?: string;
  organization_short?: string;
  organization_name?: string;

  [key: string]: unknown;
};

export type ClubSearchResult = {
  id?: string;
  name?: string;
  city?: string;
  association?: string;

  external_id?: string;
  clubname?: string;
  clubnr?: string;
  organization_id?: number | string;
  organization_name?: string;
  organization_short?: string;

  organization?: string;
  clubNumber?: string;
  clubId?: string;
  number?: string;
  org?: string;

  [key: string]: unknown;
};

export type LeagueSearchResult = {
  id?: string;
  name?: string;
  season?: string;
  region?: string;
  association?: string;
  organization?: string;
  groupId?: string;
  group_id?: string;
  leagueSlug?: string;
  league_slug?: string;
  level?: string;

  [key: string]: unknown;
};

export type PlayerTtrResponse = {
  data: {
    nuid: string;
    available: boolean;
    ttr: number | null;
    error?: unknown | null;
  };
  meta?: ResponseMeta;
  // Die rohe myTischtennis Antwort, nur direkt nach dem Abruf auf dem Gerät (für den Snapshot Upload).
  // Wird nie gespeichert.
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
    // Plätze aus derselben Vereinszeile wie der TTR. Fehlt bei älteren Backends.
    ranks?: PlayerRanks | null;
  };
  meta?: ResponseMeta;
};

// Plätze eines Spielers in den Ranglisten (Andro). gender: "m" oder "w", die Wertung von germanyGender.
export type PlayerRanks = {
  gender: string | null;
  world: number | null;
  germany: number | null;
  germanyGender: number | null;
  club: number | null;
  // Spieler in der Vereinsliste, für "Platz 3 von 41".
  clubSize: number;
};

export type AndroGender = 'all' | 'male' | 'female';

// Eine Zeile der Andro Rangliste (Spieler, Verein und Plätze wie in der Vereinsliste).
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
  // Platz in der Wertung des Filters (Deutschland gesamt oder nach Geschlecht).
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
    // Der Platz liegt hinter den 300 Zeilen, die myTT ohne Login zeigt: nur die eigene Zeile ist bekannt.
    beyond_limit: boolean;
  };
  meta?: ResponseMeta;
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
  // Ältestes Einzel zuerst.
  events: EstimatedTtrEvent[];
  coverage: {
    meetingsTotal: number;
    meetingsScanned: number;
    singlesFound: number;
    singlesRated: number;
    singlesUnrated: number;
    truncated: boolean;
    // Berichte oder Einzel, die das Backend noch nicht ausgewertet hat. Der nächste Aufruf rechnet weiter.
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
  // Die rohe myTischtennis Antwort, nur direkt nach dem Abruf auf dem Gerät (für den Snapshot Upload).
  // Wird nie gespeichert.
  raw?: unknown;
};

// Was jemand mit dir teilt: Snapshot des Besitzers, je nach Freigabe mit aktuellem TTR und/oder Verlauf.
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
  // nuid des Gegners, nur wenn die Quelle sie liefert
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
export type NormalizedPlayer = {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  clubName: string;
  licenceClub?: string;
  organization?: string;
  organizationName?: string;
  state?: string;
  ttr?: number;
  region?: string;
  personId?: string;
  internalId?: string;
  dttbPlayerId?: string;
  raw: PlayerSearchResult;
};

export type NormalizedClub = {
  id: string;
  name: string;
  city?: string;
  region?: string;
  state?: string;
  organization?: string;
  organizationName?: string;
  organizationId?: string;
  clubNumber?: string;
  association?: string;
  externalId?: string;
  raw: ClubSearchResult;
};

export type ClubTeam = {
  id: string;
  teamId?: string;
  teamName: string;
  leagueName: string;
  groupId?: string;
  association?: string;
  season?: string;
  leagueSlug?: string;
  organisation?: string;
  pointsWon?: string;
  pointsLost?: string;
  tableRank?: string;
};

export type LeagueAssociation = {
  id: string;
  association: string;
  shortName: string;
  name: string;
  androPattern?: string | null;
};

export type LeagueRegion = {
  id: string;
  name: string;
  association: string;
  season: string;
  championshipSlug: string;
  type?: 'association' | 'region';
};

export type LeagueClassReference = {
  id: string;
  name: string;
  contest?: string | null;
  association: string;
  season: string;
  championship: string;
  competitionType?: 'ligen' | 'pokalspiele';
  leagueId?: string;
  groupId: string;
  groupUrlId?: string;
  leagueSlug?: string;
};

export type LeagueReference = {
  id: string;
  name: string;
  season: string;
  level?: string;
  region: string;
  association?: string;
  groupId?: string;
  leagueSlug?: string;
};

export type PromotionState = 'promotion' | 'promotionPlayoff' | 'relegation' | 'relegationPlayoff' | 'none';

export type TableRow = {
  id: string;
  position: string;
  teamName: string;
  clubId?: string;
  matches?: string;
  wins?: string;
  draws?: string;
  losses?: string;
  games?: string;
  points?: string;
  pointsWon?: string;
  pointsLost?: string;


  ratio?: string;
  matchesWon?: string;
  matchesLost?: string;
  matchesRelation?: string;

  tendency?: string;
  riseFallState?: string;
  promotionState?: PromotionState;
  isExcluded?: boolean;
};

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
  // Ursprünglicher Termin (Datum), wenn myTischtennis ihn mitliefert.
  originalDate?: string;
  // Das Spiel wurde verlegt (Kennzeichen "V" bei myTischtennis oder anderer Termin als ursprünglich).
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

// Ein Spiel (Einzel oder Doppel) im schlanken Spielstand. home und guest sind die gewonnenen Sätze.
export type MeetingScoreGame = {
  name: string | null;
  type: string | null;
  home: number | null;
  guest: number | null;
  winner: 'home' | 'guest' | null;
  // Nur Nachnamen
  home_players: string[];
  guest_players: string[];
};

// Antwort von GET /api/meetings/:id/score (aus demselben Cache Eintrag wie der volle Spielbericht).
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

// cacheTtlMs: so lange hält das Backend den Stand frisch (ab fetchedAt). Daraus plant die App den nächsten Abruf.
export type MeetingScoreMeta = ResponseMeta & { cacheTtlMs?: number };

export type MeetingScoreResponse = {
  data: MeetingScore | null;
  meta?: MeetingScoreMeta;
};
