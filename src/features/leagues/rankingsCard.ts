import { formatRank } from '@/src/features/rankings/utils';
import type { MyRanks } from '@/src/features/rankings/types';
import type { TranslationKey, TranslationParams } from '@/src/i18n';

type Translate = (key: TranslationKey, params?: TranslationParams) => string;

/** One place on the rankings card. `suffix` is the quiet part after the number, e.g. "von 38". */
export type RankingsFigure = {
  label: string;
  value: string;
  suffix?: string;
};

export type RankingsCardContent = {
  hero: RankingsFigure | null;
  figures: RankingsFigure[];
};

type Place = { heroLabel: TranslationKey; label: TranslationKey; rank: number | null };

/**
 * What the rankings card on the leagues tab shows: the widest known place (Germany, else the own gender, else the
 * world) as the big number and the other known places small below it. Unknown places are left out.
 */
export function getRankingsCardContent(ranks: MyRanks, t: Translate, language: string): RankingsCardContent {
  const women = ranks.gender === 'w';
  const places: Place[] = [
    { heroLabel: 'leagues.rankingsHeroGermany', label: 'leagues.rankingsGermany', rank: ranks.germany },
    {
      heroLabel: women ? 'leagues.rankingsHeroWomen' : 'leagues.rankingsHeroMen',
      label: women ? 'leagues.rankingsWomen' : 'leagues.rankingsMen',
      rank: ranks.germanyGender,
    },
    { heroLabel: 'leagues.rankingsHeroWorld', label: 'leagues.rankingsWorld', rank: ranks.world },
  ];
  const known = places.filter((place) => formatRank(place.rank, language) !== '–');
  const [heroPlace, ...rest] = known;

  const figures: RankingsFigure[] = rest.map((place) => ({ label: t(place.label), value: formatRank(place.rank, language) }));

  if (ranks.club !== null) {
    // The club place sits second, between the own gender and the world, as on the card design.
    figures.splice(Math.min(1, figures.length), 0, {
      label: t('leagues.rankingsClub'),
      value: String(ranks.club),
      suffix: ranks.clubSize > 0 ? t('leagues.rankingsClubOf', { size: ranks.clubSize }) : undefined,
    });
  }

  return {
    hero: heroPlace ? { label: t(heroPlace.heroLabel), value: formatRank(heroPlace.rank, language) } : null,
    figures,
  };
}
