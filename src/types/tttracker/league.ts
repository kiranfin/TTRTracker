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
