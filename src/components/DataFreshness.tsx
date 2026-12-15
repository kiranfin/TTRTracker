import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { formatAge, type Freshness } from '../utils/staleness';

type DataFreshnessProps = {
  // Age of the shown data; null hides the line (no age known).
  freshness: Freshness | null;
  // On the dark scoreboard: board colors instead of the surface colors.
  onBoard?: boolean;
};

const ICON_SIZE = 14;

/**
 * Always shows how old the data is ("Stand: vor 5 Minuten"). When it comes from the last known state because
 * myTischtennis does not deliver, a note says it may be outdated (warning color, never color alone).
 */
export function DataFreshness({ freshness, onBoard = false }: DataFreshnessProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (!freshness) return null;

  const color = onBoard ? colors.boardMuted : freshness.stale ? colors.warning : colors.inkMuted;
  const age = formatAge(t, freshness.since);

  return (
    <View style={styles.row} accessibilityRole="text">
      <Ionicons name={freshness.stale ? 'warning-outline' : 'time-outline'} size={ICON_SIZE} color={color} />
      <Text style={[typeStyles.caption, styles.text, { color }]}>
        {freshness.stale ? t('common.staleNotice', { age }) : t('common.dataAge', { age })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1] + 2,
  },
  text: {
    flexShrink: 1,
  },
});
