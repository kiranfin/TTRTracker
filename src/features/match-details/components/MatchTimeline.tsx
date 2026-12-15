import { StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { radius, space } from '@/src/theme/spacing';
import { useScoreboardColors } from '@/src/components/ScoreboardCard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { MatchTimelineCell } from '../progress';

const CELL_MAX = 18;
const LEGEND_SWATCH = 10;
const OUTLINE_WIDTH = 1.5;
const SWATCH_RADIUS = 3;

type MatchTimelineProps = {
  cells: MatchTimelineCell[];
  homeTeam: string;
  awayTeam: string;
};

/**
 * The meeting at a glance on the scoreboard: one square per match in playing order. Home wins are filled, away wins
 * outlined, a running match is in the live color. The legend names both teams, so the colors never stand alone.
 */
export function MatchTimeline({ cells, homeTeam, awayTeam }: MatchTimelineProps) {
  const { colors } = useTheme();
  const board = useScoreboardColors();
  const { t } = useI18n();

  const home = cells.filter((cell) => cell === 'home').length;
  const guest = cells.filter((cell) => cell === 'guest').length;

  const cellStyle = (cell: MatchTimelineCell) => {
    if (cell === 'home') return { backgroundColor: board.chart, borderColor: board.chart };
    if (cell === 'running') return { backgroundColor: colors.live, borderColor: colors.live };
    if (cell === 'guest') return { borderColor: board.muted };

    return { borderColor: board.line };
  };

  return (
    <View style={styles.wrap}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('match.timelineLabel', { home, guest, homeTeam, guestTeam: awayTeam })}
        style={styles.cells}
      >
        {cells.map((cell, index) => (
          <View key={index} style={[styles.cell, cellStyle(cell)]} />
        ))}
      </View>

      <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: board.chart, borderColor: board.chart }]} />
          <Text style={[typeStyles.caption, styles.legendText, { color: board.muted }]} numberOfLines={1}>
            {homeTeam}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderColor: board.muted }]} />
          <Text style={[typeStyles.caption, styles.legendText, { color: board.muted }]} numberOfLines={1}>
            {awayTeam}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[2],
  },
  cells: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space[1],
  },
  cell: {
    flex: 1,
    maxWidth: CELL_MAX,
    aspectRatio: 1,
    borderRadius: radius.xs,
    borderWidth: OUTLINE_WIDTH,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space[4],
  },
  legendItem: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  swatch: {
    width: LEGEND_SWATCH,
    height: LEGEND_SWATCH,
    borderRadius: SWATCH_RADIUS,
    borderWidth: OUTLINE_WIDTH,
  },
  legendText: {
    flexShrink: 1,
  },
});
