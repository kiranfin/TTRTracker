import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric } from '@/src/theme/typography';
import { hapticSelection } from '@/src/utils/haptics';
import { styles } from '../styles';
import { buildPageItems } from '../utils';

type RankingPagerProps = {
  page: number;
  pages: number;
  disabled?: boolean;
  onChange: (page: number) => void;
};

// "‹ 1 2 3 4 … 15 ›": blättert seitenweise, kein Nachladen beim Scrollen.
export function RankingPager({ page, pages, disabled, onChange }: RankingPagerProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (pages <= 1) return null;

  const go = (next: number) => {
    if (disabled || next < 1 || next > pages || next === page) return;

    hapticSelection();
    onChange(next);
  };

  const arrow = (direction: 'prev' | 'next') => {
    const target = direction === 'prev' ? page - 1 : page + 1;
    const off = target < 1 || target > pages;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(direction === 'prev' ? 'rankings.previousPage' : 'rankings.nextPage')}
            disabled={off || disabled}
            onPress={() => go(target)}
            style={({ pressed }) => [
              styles.pagerButton,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: off ? 0.35 : pressed ? 0.7 : 1 },
            ]}
        >
          <Ionicons name={direction === 'prev' ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.text} />
        </Pressable>
    );
  };

  return (
      <View style={styles.pager} accessibilityRole="toolbar">
        {arrow('prev')}

        {buildPageItems(page, pages).map((item, index) => {
          if (item === 'gap') {
            return (
                <Text key={`gap-${index}`} style={[numeric.small, styles.pagerGap, { color: colors.mutedText }]}>
                  …
                </Text>
            );
          }

          const active = item === page;

          return (
              <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityLabel={t('rankings.pageLabel', { page: item })}
                  accessibilityState={{ selected: active }}
                  disabled={disabled}
                  onPress={() => go(item)}
                  style={({ pressed }) => [
                    styles.pagerButton,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
              >
                <Text style={[numeric.row, { color: active ? colors.primaryForeground : colors.text }]}>{item}</Text>
              </Pressable>
          );
        })}

        {arrow('next')}
      </View>
  );
}
