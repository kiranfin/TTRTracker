import type { AndroGender } from '@/src/types/tttracker';

export type AgeClass = 'all' | 'u13' | 'u15' | 'u19' | 'o40' | 'o50' | 'o60' | 'custom';

export type RankingPeriod = 'current' | 'previous';

// Filter of the ranking as the user sees it. The birth years are only computed at fetch time from the age
// group and the season (toApiFilter), only "custom" stores them itself.
export type RankingFilter = {
  country: 'DE' | 'all';
  gender: AndroGender;
  // "all" or the Andro pattern of an association (e.g. DE.SW.R5.20).
  association: string;
  ageClass: AgeClass;
  birthFrom?: number;
  birthTo?: number;
  period: RankingPeriod;
};

export type RankingAssociation = {
  // Abbreviation of the association in the app (e.g. TTBW), matches organization of the me-club.
  association: string;
  name: string;
  shortName: string;
  pattern: string;
};

// Placements of the own player for the card in the leagues overview.
export type MyRanks = {
  germany: number | null;
  germanyGender: number | null;
  gender: 'm' | 'w' | null;
  world: number | null;
  club: number | null;
  clubSize: number;
};
