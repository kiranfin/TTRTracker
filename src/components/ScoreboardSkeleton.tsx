import { StyleSheet, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { typeStyles } from '../theme/typography';
import { Skeleton, SkeletonPulse } from './SkeletonRow';
import { Sparkline } from './Sparkline';

type ScoreboardSkeletonProps = {
  // Placeholder color, the line color of the scoreboard
  color: string;
  sparklineHeight: number;
  // Number of key figures below, 0 hides the strip
  statCount: number;
};

const NUMBER_WIDTH = 136;
const NUMBER_HEIGHT = 52;
const PILL_WIDTH = 96;
const PILL_HEIGHT = 24;
const STAT_LABEL_HEIGHT = 10;
const STAT_VALUE_HEIGHT = 18;
const AREA_OPACITY = 0.35;
// A gentle rise, so the placeholder reads as a history line
const PLACEHOLDER_SERIES = [4, 5, 4.4, 6, 5.5, 7.2, 6.6, 8];

/** The loading state of the scoreboard in the shape of its content: number with pill, history line and key figures. */
export function ScoreboardSkeleton({ color, sparklineHeight, statCount }: ScoreboardSkeletonProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.numberRow}>
        <Skeleton color={color} width={NUMBER_WIDTH} height={NUMBER_HEIGHT} />
        <Skeleton color={color} width={PILL_WIDTH} height={PILL_HEIGHT} style={styles.pill} />
      </View>

      <SkeletonPulse>
        <Sparkline values={PLACEHOLDER_SERIES} color={color} height={sparklineHeight} fillOpacity={AREA_OPACITY} />
      </SkeletonPulse>

      {statCount > 0 ? (
        <View style={[styles.stats, { borderTopColor: color }]}>
          {Array.from({ length: statCount }, (_, index) => (
            <View key={index} style={styles.stat}>
              <Skeleton color={color} width="45%" height={STAT_LABEL_HEIGHT} />
              <Skeleton color={color} width="60%" height={STAT_VALUE_HEIGHT} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[3],
  },
  numberRow: {
    height: typeStyles.numDisplay.lineHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  pill: {
    borderRadius: radius.full,
  },
  stats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: space[3],
  },
  stat: {
    flex: 1,
    gap: space[2],
  },
});
