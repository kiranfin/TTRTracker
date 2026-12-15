import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Chip, ChipRow } from '@/src/components/Chip';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { hapticSelection } from '@/src/utils/haptics';
import { styles } from '../styles';
import type { RankingAssociation, RankingFilter } from '../types';
import { BIRTH_YEAR_MIN, birthYearMax } from '../utils';

type ActiveFilterChipsProps = {
  filter: RankingFilter;
  associations: RankingAssociation[];
  // Number of filters besides the gender, shown on the filter chip
  count: number;
  onPress: () => void;
  onChange: (filter: RankingFilter) => void;
};

type ActiveItem = { key: string; label: string; without: RankingFilter };

const REMOVE_ICON_SIZE = 16;
const LABEL_HIT_SLOP = { top: 8, bottom: 8, left: 8 };
const REMOVE_HIT_SLOP = { top: 8, bottom: 8, right: 8, left: 4 };

function RemovableChip({ label, onPress, onRemove }: { label: string; onPress: () => void; onRemove: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <View style={[styles.removableChip, { backgroundColor: colors.accentSoft }]}>
        <Pressable
            accessibilityRole="button"
            onPress={() => {
              hapticSelection();
              onPress();
            }}
            hitSlop={LABEL_HIT_SLOP}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('rankings.removeFilter', { label })}
            onPress={() => {
              hapticSelection();
              onRemove();
            }}
            hitSlop={REMOVE_HIT_SLOP}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name="close" size={REMOVE_ICON_SIZE} color={colors.accentInk} />
        </Pressable>
      </View>
  );
}

/**
 * The filter chip with the number of active filters, followed by one removable chip per active filter.
 * A tap opens the filter sheet, the x takes a single filter out.
 */
export function ActiveFilterChips({ filter, associations, count, onPress, onChange }: ActiveFilterChipsProps) {
  const { t } = useI18n();
  const items: ActiveItem[] = [];

  if (filter.country === 'all') {
    items.push({ key: 'country', label: t('rankings.nationAllChip'), without: { ...filter, country: 'DE' } });
  }

  if (filter.association !== 'all') {
    const match = associations.find((item) => item.pattern === filter.association);

    items.push({
      key: 'association',
      label: match?.shortName || match?.name || t('rankings.association'),
      without: { ...filter, association: 'all' },
    });
  }

  if (filter.ageClass !== 'all') {
    items.push({
      key: 'age',
      label:
          filter.ageClass === 'custom'
              ? t('rankings.ageCustomRange', { from: filter.birthFrom ?? BIRTH_YEAR_MIN, to: filter.birthTo ?? birthYearMax() })
              : t(`rankings.age.${filter.ageClass}`),
      without: { ...filter, ageClass: 'all', birthFrom: undefined, birthTo: undefined },
    });
  }

  if (filter.period === 'previous') {
    items.push({ key: 'period', label: t('rankings.periodPreviousChip'), without: { ...filter, period: 'current' } });
  }

  return (
      <ChipRow>
        <Chip label={count > 0 ? `${t('rankings.filter')} · ${count}` : t('rankings.filter')} onPress={onPress} />
        {items.map((item) => (
            <RemovableChip key={item.key} label={item.label} onPress={onPress} onRemove={() => onChange(item.without)} />
        ))}
      </ChipRow>
  );
}
