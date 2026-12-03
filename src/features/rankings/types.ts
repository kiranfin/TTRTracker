import type { AndroGender } from '@/src/types/tttracker';

export type AgeClass = 'all' | 'u13' | 'u15' | 'u19' | 'o40' | 'o50' | 'o60' | 'custom';

export type RankingPeriod = 'current' | 'previous';

// Filter der Rangliste, wie ihn der Nutzer sieht. Die Jahrgänge werden erst beim Abruf aus der Altersklasse
// und der Saison berechnet (toApiFilter), nur "custom" speichert sie selbst.
export type RankingFilter = {
  country: 'DE' | 'all';
  gender: AndroGender;
  // "all" oder das Andro Muster eines Verbands (z.B. DE.SW.R5.20).
  association: string;
  ageClass: AgeClass;
  birthFrom?: number;
  birthTo?: number;
  period: RankingPeriod;
};

export type RankingAssociation = {
  // Kürzel des Verbands in der App (z.B. TTBW), passt zu organization des Ich Vereins.
  association: string;
  name: string;
  shortName: string;
  pattern: string;
};

// Platzierungen des eigenen Spielers für die Karte in der Ligen Übersicht.
export type MyRanks = {
  germany: number | null;
  germanyGender: number | null;
  gender: 'm' | 'w' | null;
  world: number | null;
  club: number | null;
  clubSize: number;
};
