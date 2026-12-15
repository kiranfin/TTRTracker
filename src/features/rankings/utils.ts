import type { AndroRankingFilter } from '@/src/api/tttracker';
import type { AndroRankingEntry, PlayerRanks } from '@/src/types/tttracker';
import { getCurrentSeason } from '@/src/utils/dates';
import type { Freshness, ResponseMeta } from '@/src/utils/staleness';
import type { AgeClass, MyRanks, RankingFilter } from './types';

// Die Seite bietet Jahrgänge von 1926 bis "Jahr minus 5" an.
export const BIRTH_YEAR_MIN = 1926;

export const AGE_CLASSES: AgeClass[] = ['all', 'u13', 'u15', 'u19', 'o40', 'o50', 'o60', 'custom'];

export const DEFAULT_RANKING_FILTER: RankingFilter = {
  country: 'DE',
  gender: 'all',
  association: 'all',
  ageClass: 'all',
  period: 'current',
};

// Die Altersklassen hängen an der Saison (Juli bis Juni): in 26/27 ist U19 der Jahrgang 2008 und jünger.
function seasonStartYear(now: Date) {
  return 2000 + Number(getCurrentSeason(now).slice(0, 2));
}

export function birthYearMax(now = new Date()) {
  return now.getFullYear() - 5;
}

// Jahrgang "von" und "bis" einer Altersklasse. Fehlt eine Grenze, gilt die der Seite.
export function ageClassRange(ageClass: Exclude<AgeClass, 'custom'>, now = new Date()) {
  const start = seasonStartYear(now);

  switch (ageClass) {
    case 'u13':
      return { from: start - 12, to: undefined };
    case 'u15':
      return { from: start - 14, to: undefined };
    case 'u19':
      return { from: start - 18, to: undefined };
    case 'o40':
      return { from: undefined, to: start - 39 };
    case 'o50':
      return { from: undefined, to: start - 49 };
    case 'o60':
      return { from: undefined, to: start - 59 };
    default:
      return { from: undefined, to: undefined };
  }
}

function clampYear(value: number | undefined, now: Date) {
  if (value === undefined || !Number.isFinite(value)) return undefined;

  return Math.min(birthYearMax(now), Math.max(BIRTH_YEAR_MIN, Math.round(value)));
}

export function birthRangeOf(filter: RankingFilter, now = new Date()) {
  if (filter.ageClass === 'custom') {
    let from = clampYear(filter.birthFrom, now);
    let to = clampYear(filter.birthTo, now);

    if (from !== undefined && to !== undefined && from > to) [from, to] = [to, from];

    return { from, to };
  }

  const range = ageClassRange(filter.ageClass, now);

  return { from: clampYear(range.from, now), to: clampYear(range.to, now) };
}

// Ein Verbandsfilter gibt es nur mit der deutschen Liste (die Seite kennt ihn sonst nicht).
export function toApiFilter(filter: RankingFilter, now = new Date()): AndroRankingFilter {
  const { from, to } = birthRangeOf(filter, now);

  return {
    country: filter.association !== 'all' ? 'DE' : filter.country,
    gender: filter.gender,
    association: filter.association,
    birthFrom: from,
    birthTo: to,
    period: filter.period,
  };
}

// Schlüssel für Effekte: ändert sich nur, wenn sich der Abruf ändert.
export function filterKey(filter: RankingFilter) {
  return JSON.stringify(toApiFilter(filter));
}

// Standardfilter: deutsche Liste ohne Verband und Alter, aktueller Q-TTR. Genau darin zählt auch die Platzierung.
export function isDefaultFilter(filter: RankingFilter) {
  return (
      filter.country === 'DE' &&
      filter.association === 'all' &&
      filter.ageClass === 'all' &&
      filter.period === 'current'
  );
}

// Anzahl der Filter neben dem Geschlecht, für die Zahl am Filter Button.
export function countActiveFilters(filter: RankingFilter) {
  return (
      Number(filter.country === 'all') +
      Number(filter.association !== 'all') +
      Number(filter.ageClass !== 'all') +
      Number(filter.period === 'previous')
  );
}

function toYear(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

// Liest einen gespeicherten Filter, auch aus älteren oder kaputten Einträgen.
export function normalizeRankingFilter(value: unknown): RankingFilter {
  if (typeof value !== 'object' || value === null) return DEFAULT_RANKING_FILTER;

  const raw = value as Record<string, unknown>;
  const ageClass = AGE_CLASSES.includes(raw.ageClass as AgeClass) ? (raw.ageClass as AgeClass) : 'all';
  const gender = raw.gender === 'male' || raw.gender === 'female' ? raw.gender : 'all';
  const association = typeof raw.association === 'string' && raw.association.trim() ? raw.association : 'all';

  return {
    country: raw.country === 'all' && association === 'all' ? 'all' : 'DE',
    gender,
    association,
    ageClass,
    birthFrom: ageClass === 'custom' ? toYear(raw.birthFrom) : undefined,
    birthTo: ageClass === 'custom' ? toYear(raw.birthTo) : undefined,
    period: raw.period === 'previous' ? 'previous' : 'current',
  };
}

export function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;

  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);

  return null;
}

// 38575 wird zu "38.575" (de) bzw. "38,575" (en).
export function formatRank(value: number | null | undefined, language: string) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';

  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, language === 'de' ? '.' : ',');
}

// Width of one character of a rank in the row style (17 pt tabular figures) with some room, and the narrowest column
const RANK_CHAR_WIDTH = 11;
export const RANK_COLUMN_MIN_WIDTH = 52;

/** Width of the rank column, so the longest rank shown ("12.345") fits on one line in every row. */
export function getRankColumnWidth(ranks: (number | null | undefined)[], language: string) {
  const longest = ranks.reduce<number>((max, rank) => Math.max(max, formatRank(rank, language).length), 0);

  return Math.max(RANK_COLUMN_MIN_WIDTH, Math.ceil(longest * RANK_CHAR_WIDTH));
}

export function entryName(entry: AndroRankingEntry) {
  const full = entry.full_name?.trim();

  if (full) return full;

  return [entry.firstname, entry.lastname].filter((part) => part && part.trim()).join(' ') || '–';
}

export function entryTtr(entry: AndroRankingEntry) {
  return toNumber(entry.ttr) ?? toNumber(entry.qttr);
}

// Platz in der Tabelle: die Position im Filter, ohne sie zählt die Zeile auf der Seite.
export function entryPosition(entry: AndroRankingEntry, page: number, pageSize: number, index: number) {
  return toNumber(entry.position) ?? (page - 1) * pageSize + index + 1;
}

// Stand der Rangliste. Die Backend Caches halten 12 Stunden, die allgemeine Grenze von 2 Stunden würde
// jede Liste zu früh als veraltet melden. Veraltet ist sie nur, wenn myTischtennis nicht geliefert hat.
export function getRankingFreshness(meta: ResponseMeta | null | undefined): Freshness | null {
  if (!meta?.fetchedAt) return null;

  const since = typeof meta.fetchedAt === 'number' ? meta.fetchedAt : Date.parse(meta.fetchedAt);

  return Number.isFinite(since) ? { since, stale: meta.source === 'stale' } : null;
}

// Plätze aus der Antwort des Backends für die Anzeige. null, wenn gar kein Platz bekannt ist.
export function toMyRanks(ranks: PlayerRanks | null | undefined): MyRanks | null {
  if (!ranks) return null;

  if (ranks.germany === null && ranks.germanyGender === null && ranks.world === null && ranks.club === null) {
    return null;
  }

  return {
    germany: ranks.germany,
    germanyGender: ranks.germanyGender,
    gender: ranks.gender === 'm' || ranks.gender === 'w' ? ranks.gender : null,
    world: ranks.world,
    club: ranks.club,
    clubSize: ranks.clubSize,
  };
}
