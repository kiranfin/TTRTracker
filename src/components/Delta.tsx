import { Ionicons } from '@expo/vector-icons';
import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';

import { withAlpha } from '../theme/colorUtils';
import { radius, space } from '../theme/spacing';
import { useTheme, type AppColors } from '../theme/ThemeProvider';
import { numeralText } from '../theme/typography';

type DeltaValue = number | null | undefined;

type DeltaTextProps = {
  value: DeltaValue;
  // Shown when the value is missing
  fallback?: string;
  decimals?: number;
  arrow?: boolean;
  size?: number;
  style?: StyleProp<TextStyle>;
};

function isValid(value: DeltaValue): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// A real minus sign instead of a hyphen, so signs have the same width.
export function formatDelta(value: DeltaValue, decimals = 0) {
  if (!isValid(value)) return '–';

  const rounded = decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);
  const text = (decimals > 0 ? Math.abs(rounded).toFixed(decimals).replace('.', ',') : String(Math.abs(rounded)));

  if (rounded > 0) return `+${text}`;
  if (rounded < 0) return `−${text}`;
  return '±0';
}

/** Gain, loss or no change in text color. `onBoard` uses the scoreboard's own colors. */
export function getDeltaColor(value: DeltaValue, colors: AppColors, onBoard = false) {
  if (!isValid(value) || value === 0) return onBoard ? colors.boardMuted : colors.inkMuted;
  if (value > 0) return onBoard ? colors.boardPositive : colors.positive;

  return onBoard ? colors.boardNegative : colors.negative;
}

const DEFAULT_TEXT_SIZE = 17;
const ARROW_SIZE = 14;
const BOARD_PILL_ALPHA = 0.14;

export function DeltaText({ value, fallback, decimals = 0, arrow, size = DEFAULT_TEXT_SIZE, style }: DeltaTextProps) {
  const { colors } = useTheme();
  const color = getDeltaColor(value, colors);
  const valid = isValid(value);

  return (
    <View style={styles.inline}>
      {arrow && valid && value !== 0 ? (
        <Ionicons name={value > 0 ? 'arrow-up' : 'arrow-down'} size={size} color={color} />
      ) : null}

      <Text style={[numeralText(size), { color }, style]}>
        {valid ? formatDelta(value, decimals) : fallback ?? '–'}
      </Text>
    </View>
  );
}

type DeltaPillProps = {
  value: DeltaValue;
  decimals?: number;
  // Text after the number, e.g. "in 30 Tagen"
  suffix?: string;
  // On the dark scoreboard: board colors on a translucent tint
  onBoard?: boolean;
};

/** Change as a pill. Direction is always shown by an arrow (or the sign for zero), never by color alone. */
export function DeltaPill({ value, decimals = 0, suffix, onBoard }: DeltaPillProps) {
  const { colors } = useTheme();
  const valid = isValid(value);

  const color = getDeltaColor(value, colors, onBoard);
  const neutral = !valid || value === 0;
  const backgroundColor = onBoard
    ? neutral
      ? colors.boardLine
      : withAlpha(color, BOARD_PILL_ALPHA)
    : neutral
      ? colors.surfaceSunken
      : value > 0
        ? colors.positiveSoft
        : colors.negativeSoft;

  // With an arrow only the amount is shown, the arrow carries the sign.
  const label = valid && value !== 0 ? String(Math.abs(Math.round(value))) : formatDelta(value, decimals);

  return (
    <View style={[styles.pill, { backgroundColor }]}>
      {valid && value !== 0 ? <Ionicons name={value > 0 ? 'arrow-up' : 'arrow-down'} size={ARROW_SIZE} color={color} /> : null}

      <Text style={[styles.pillText, { color }]}>
        {label}
        {suffix ? ` ${suffix}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.half,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.half,
    height: 26,
    paddingHorizontal: space[2],
    borderRadius: radius.xs,
  },
  pillText: {
    ...numeralText(14),
  },
});
