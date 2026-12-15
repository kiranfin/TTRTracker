import { StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { radius, space } from '@/src/theme/spacing';
import { useScoreboardColors } from '@/src/components/ScoreboardCard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, tabularNums, typeStyles } from '@/src/theme/typography';
import type { HomeGoal } from '../hooks/useHomeGoal';

const BAR_HEIGHT = 8;

/** The way to the TTR goal inside the home scoreboard: goal and points left above an accent bar. */
export function HomeGoalBar({ goal }: { goal: HomeGoal }) {
  const { colors } = useTheme();
  const { track } = useScoreboardColors();
  const { t } = useI18n();

  const status = goal.reached ? t('home.goalReached') : t('home.goalRemaining', { n: goal.remaining });

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('home.goalLabel', { goal: goal.goal })}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(goal.fraction * 100), text: status }}
    >
      <View style={styles.head}>
        <Text style={[typeStyles.caption, font('600'), { color: colors.inkMuted }]}>{t('home.goalShort', { goal: goal.goal })}</Text>
        <Text style={[typeStyles.caption, font('600'), tabularNums, { color: colors.accentInk }]}>{status}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: track }]}>
        <View style={[styles.fill, { width: `${goal.fraction * 100}%`, backgroundColor: colors.accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[1],
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space[2],
  },
  track: {
    height: BAR_HEIGHT,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
});
