import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getTintLine, getTintSurface, getTintTrack } from '../theme/accentTokens';
import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';
import type { Freshness } from '../utils/staleness';
import { DataFreshness } from './DataFreshness';
import { DeltaPill } from './Delta';
import { ScoreboardSkeleton } from './ScoreboardSkeleton';
import { Sparkline } from './Sparkline';

export type ScoreboardStat = {
  label: string;
  value: string;
};

/** `accent`: the tinted card for your own data. `plain`: the same layout on a normal surface, for other players. */
export type ScoreboardTone = 'accent' | 'plain';

type ScoreboardCardProps = {
  // Small title line, e.g. "Dein TTR"
  label: string;
  // Right of the label, e.g. a Badge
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
  // Between the number block and the stats, e.g. the progress to the TTR goal
  footer?: ReactNode;
  tone?: ScoreboardTone;
};

const SPARKLINE_HEIGHT = 56;
const AREA_OPACITY = 0.16;

/** The colors of the scoreboard in a tone, for content placed on it too. */
export function useScoreboardColors(tone: ScoreboardTone = 'accent') {
  const { colors, isDark } = useTheme();
  const accent = tone === 'accent';

  return {
    surface: accent ? getTintSurface(colors.accent, colors.surface, isDark) : colors.surface,
    line: accent ? getTintLine(colors.accent, colors.surface, isDark) : colors.line,
    // Empty part of bars on the card
    track: accent ? getTintTrack(colors.accent, colors.surface, isDark) : colors.surfaceSunken,
    text: colors.ink,
    number: accent ? colors.accentInk : colors.ink,
    muted: colors.inkMuted,
    chart: colors.accent,
  };
}

/**
 * The scoreboard that holds a TTR or a live score: by default a card in the accent tint that follows the theme.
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
  footer,
  tone = 'accent',
}: ScoreboardCardProps) {
  const tones = useScoreboardColors(tone);

  const header = (
    <View style={styles.labelRow}>
      <Text style={[typeStyles.bodySm, font('600'), styles.label, { color: tones.muted }]} numberOfLines={1}>
        {label}
      </Text>
      {labelRight}
    </View>
  );

  const body = loading ? (
    <ScoreboardSkeleton color={tones.line} sparklineHeight={SPARKLINE_HEIGHT} statCount={stats?.length ?? 0} />
  ) : error ? (
    <View style={styles.body}>
      <Text style={[typeStyles.body, { color: tones.text }]}>{error}</Text>
      {onRetry && retryLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, { borderColor: tones.muted, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[typeStyles.label, { color: tones.text }]}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  ) : (
    <View style={styles.body}>
      {children ?? (
        <>
          <View style={styles.numberRow}>
            <Text style={[typeStyles.numDisplay, { color: tones.number }]} numberOfLines={1}>
              {value ?? '–'}
            </Text>
            {delta !== undefined ? <DeltaPill value={delta} suffix={deltaSuffix} /> : null}
          </View>

          {series && series.length > 1 ? (
            <Sparkline
              values={series}
              color={tones.chart}
              height={SPARKLINE_HEIGHT}
              fillOpacity={AREA_OPACITY}
              endDot
            />
          ) : null}
        </>
      )}

      {footer}

      {stats && stats.length > 0 ? (
        <View style={[styles.stats, { borderTopColor: tones.line }]}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.stat}>
              <Text style={[typeStyles.caption, { color: tones.muted }]} numberOfLines={1}>
                {stat.label}
              </Text>
              <Text style={[typeStyles.numMd, { color: tones.text }]} numberOfLines={1}>
                {stat.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {freshness ? <DataFreshness freshness={freshness} /> : null}
    </View>
  );

  const surface = [styles.card, { backgroundColor: tones.surface, borderColor: tones.line }];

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
