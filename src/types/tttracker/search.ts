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
