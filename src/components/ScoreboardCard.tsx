import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';
import type { Freshness } from '../utils/staleness';
import { DataFreshness } from './DataFreshness';
import { DeltaPill } from './Delta';
import { Skeleton } from './SkeletonRow';
import { Sparkline } from './Sparkline';

export type ScoreboardStat = {
  label: string;
  value: string;
};

type ScoreboardCardProps = {
  // Small title line, e.g. "Dein TTR"
  label: string;
  // Right of the label, e.g. a Badge with onBoard
  labelRight?: ReactNode;
  // The big number; null/undefined shows a dash
  value?: string | number | null;
  delta?: number | null;
  deltaSuffix?: string;
  series?: number[];
  stats?: ScoreboardStat[];
  freshness?: Freshness | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  // Replaces the number block, e.g. the live score of a match
  children?: ReactNode;
};

const SPARKLINE_HEIGHT = 56;
const SKELETON_NUMBER_HEIGHT = 64;

/**
 * The scoreboard: a dark navy surface in both themes that holds your TTR or a live score.
 * Exactly one per screen. Shows its own loading and error states.
 */
export function ScoreboardCard({
  label,
  labelRight,
  value,
  delta,
  deltaSuffix,
  series,
  stats,
  freshness,
  loading,
  error,
  onRetry,
  retryLabel,
  onPress,
  accessibilityLabel,
  children,
}: ScoreboardCardProps) {
  const { colors, elevation } = useTheme();

  const header = (
    <View style={styles.labelRow}>
      <Text style={[typeStyles.bodySm, font('600'), styles.label, { color: colors.boardMuted }]} numberOfLines={1}>
        {label}
      </Text>
      {labelRight}
    </View>
  );

  const body = loading ? (
    <View style={styles.body}>
      <Skeleton color={colors.boardLine} width={160} height={SKELETON_NUMBER_HEIGHT} />
      <Skeleton color={colors.boardLine} height={SPARKLINE_HEIGHT} />
    </View>
  ) : error ? (
    <View style={styles.body}>
      <Text style={[typeStyles.body, { color: colors.onBoard }]}>{error}</Text>
      {onRetry && retryLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, { borderColor: colors.boardMuted, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[typeStyles.label, { color: colors.onBoard }]}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  ) : (
    <View style={styles.body}>
      {children ?? (
        <>
          <View style={styles.numberRow}>
            <Text style={[typeStyles.numDisplay, { color: colors.onBoard }]} numberOfLines={1}>
              {value ?? '–'}
            </Text>
            {delta !== undefined ? <DeltaPill value={delta} suffix={deltaSuffix} onBoard /> : null}
          </View>

          {series && series.length > 1 ? (
            <Sparkline values={series} color={colors.boardAccent} height={SPARKLINE_HEIGHT} />
          ) : null}
        </>
      )}

      {stats && stats.length > 0 ? (
        <View style={[styles.stats, { borderTopColor: colors.boardLine }]}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.stat}>
              <Text style={[typeStyles.caption, { color: colors.boardMuted }]} numberOfLines={1}>
                {stat.label}
              </Text>
              <Text style={[typeStyles.numMd, { color: colors.onBoard }]} numberOfLines={1}>
                {stat.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {freshness ? <DataFreshness freshness={freshness} onBoard /> : null}
    </View>
  );

  const surface = [styles.card, elevation.raised, { backgroundColor: colors.board, borderColor: colors.boardLine }];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        style={({ pressed }) => [...surface, pressed && styles.pressed]}
      >
        {header}
        {body}
      </Pressable>
    );
  }

  return (
    <View style={surface}>
      {header}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space[5],
    gap: space[2],
  },
  pressed: {
    opacity: 0.92,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  label: {
    flexShrink: 1,
  },
  body: {
    gap: space[3],
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  stats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: space[3],
  },
  stat: {
    flex: 1,
  },
  retry: {
    alignSelf: 'flex-start',
    height: 44,
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
