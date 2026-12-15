import type { MyRanks } from '@/src/features/rankings/types';
import type { TranslationKey, TranslationParams } from '@/src/i18n';
import { de } from '@/src/i18n/de';
import { getRankingsCardContent } from './rankingsCard';

// The German text of a leagues key with its {{params}} filled in, like the provider does
function t(key: TranslationKey, params?: TranslationParams) {
  const leagues: Record<string, string> = de.leagues;
  const text = leagues[key.replace('leagues.', '')] ?? key;

  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params?.[name] ?? ''));
}

const allPlaces: MyRanks = { germany: 12345, germanyGender: 11208, gender: 'm', world: 48917, club: 4, clubSize: 38 };

describe('getRankingsCardContent', () => {
  it('puts Germany first and the gender, club and world places below it', () => {
    const content = getRankingsCardContent(allPlaces, t, 'de');

    expect(content.hero).toEqual({ label: 'Dein Platz in Deutschland', value: '12.345' });
    expect(content.figures).toEqual([
      { label: 'Herren', value: '11.208' },
      { label: 'Verein', value: '4', suffix: 'von 38' },
      { label: 'Welt', value: '48.917' },
    ]);
  });

  it('falls back to the women place when Germany is unknown', () => {
    const content = getRankingsCardContent({ ...allPlaces, germany: null, gender: 'w' }, t, 'de');

    expect(content.hero).toEqual({ label: 'Dein Platz bei den Damen', value: '11.208' });
    expect(content.figures.map((figure) => figure.label)).toEqual(['Welt', 'Verein']);
  });

  it('shows the club place without a size when the club size is unknown', () => {
    const content = getRankingsCardContent({ ...allPlaces, clubSize: 0 }, t, 'de');

    expect(content.figures[1]).toEqual({ label: 'Verein', value: '4', suffix: undefined });
  });

  it('has no hero when only the club place is known', () => {
    const content = getRankingsCardContent(
      { germany: null, germanyGender: null, gender: null, world: null, club: 2, clubSize: 10 },
      t,
      'de',
    );

    expect(content.hero).toBeNull();
    expect(content.figures).toEqual([{ label: 'Verein', value: '2', suffix: 'von 10' }]);
  });
});
