import { Chip, ChipRow } from '@/src/components/Chip';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { RankingAssociation, RankingFilter } from '../types';
import { BIRTH_YEAR_MIN, birthYearMax } from '../utils';

type ActiveFilterChipsProps = {
  filter: RankingFilter;
  associations: RankingAssociation[];
  onPress: () => void;
};

// Zeigt, was neben dem Geschlecht gefiltert ist. Ein Tipp öffnet den Filter. Ohne Filter erscheint nichts.
export function ActiveFilterChips({ filter, associations, onPress }: ActiveFilterChipsProps) {
  const { t } = useI18n();
  const labels: string[] = [];

  if (filter.country === 'all') labels.push(t('rankings.nationAll'));

  if (filter.association !== 'all') {
    const match = associations.find((item) => item.pattern === filter.association);
    labels.push(match?.shortName || match?.name || t('rankings.association'));
  }

  if (filter.ageClass !== 'all') {
    if (filter.ageClass === 'custom') {
      labels.push(
          t('rankings.ageCustomRange', {
            from: filter.birthFrom ?? BIRTH_YEAR_MIN,
            to: filter.birthTo ?? birthYearMax(),
          }),
      );
    } else {
      labels.push(t(`rankings.age.${filter.ageClass}`));
    }
  }

  if (filter.period === 'previous') labels.push(t('rankings.periodPrevious'));

  if (labels.length === 0) return null;

  return (
      <ChipRow>
        {labels.map((label) => (
            <Chip key={label} label={label} active onPress={onPress} />
        ))}
      </ChipRow>
  );
}
