import { type PlayerSearchResult, type ClubSearchResult } from './search';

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
