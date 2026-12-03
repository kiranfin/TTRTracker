import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { ChipRow } from '@/src/components/Chip';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { hapticSelection } from '@/src/utils/haptics';
import { styles } from '../styles';
import type { RankingAssociation, RankingFilter } from '../types';
import { BIRTH_YEAR_MIN, birthYearMax } from '../utils';

type ActiveFilterChipsProps = {
  filter: RankingFilter;
  associations: RankingAssociation[];
  onPress: () => void;
  onChange: (filter: RankingFilter) => void;
};

type ActiveItem = { key: string; label: string; without: RankingFilter };

function RemovableChip({ label, onPress, onRemove }: { label: string; onPress: () => void; onRemove: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <View style={[styles.removableChip, { backgroundColor: colors.text, borderColor: colors.text }]}>
        <Pressable
            accessibilityRole="button"
            onPress={() => {
              hapticSelection();
              onPress();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8 }}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Text style={[typography.metaStrong, { fontSize: 14, color: colors.card }]} numberOfLines={1}>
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
            hitSlop={{ top: 8, bottom: 8, right: 8, left: 4 }}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name="close" size={16} color={colors.card} />
        </Pressable>
      </View>
  );
}

// Zeigt, was neben dem Geschlecht gefiltert ist. Ein Tipp öffnet den Filter, das x nimmt den einzelnen Filter
// heraus. Ohne Filter erscheint nichts.
export function ActiveFilterChips({ filter, associations, onPress, onChange }: ActiveFilterChipsProps) {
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

  if (items.length === 0) return null;

  return (
      <ChipRow>
        {items.map((item) => (
            <RemovableChip key={item.key} label={item.label} onPress={onPress} onRemove={() => onChange(item.without)} />
        ))}
      </ChipRow>
  );
}
