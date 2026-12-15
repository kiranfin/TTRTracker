import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme, type AppColors } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';
import { withAlpha } from '../theme/colorUtils';
import { LiveDot } from './LiveDot';

export type BadgeTone = 'neutral' | 'accent' | 'pos' | 'neg' | 'warn' | 'live';

type BadgeProps = {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  // On the dark scoreboard: board colors instead of the surface colors
  onBoard?: boolean;
};

const BADGE_HEIGHT = 22;
const ICON_SIZE = 14;
const BOARD_LIVE_ALPHA = 0.16;

function getTonePalette(tone: BadgeTone, colors: AppColors, onBoard: boolean) {
  if (onBoard) {
    return tone === 'live'
      ? { background: withAlpha(colors.boardLive, BOARD_LIVE_ALPHA), text: colors.boardLive }
      : { background: colors.boardLine, text: colors.boardMuted };
  }

  switch (tone) {
    case 'accent':
      return { background: colors.accentSoft, text: colors.accentInk };
    case 'pos':
      return { background: colors.positiveSoft, text: colors.positive };
    case 'neg':
      return { background: colors.negativeSoft, text: colors.negative };
    case 'warn':
      return { background: colors.warningSoft, text: colors.warning };
    case 'live':
      return { background: colors.liveSoft, text: colors.live };
    case 'neutral':
      return { background: colors.surfaceSunken, text: colors.inkMuted };
  }
}

/** Small status label. The live tone always shows a pulsing dot next to its text. */
export function Badge({ children, tone = 'neutral', icon, onBoard = false }: BadgeProps) {
  const { colors } = useTheme();
  const palette = getTonePalette(tone, colors, onBoard);

  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      {tone === 'live' ? <LiveDot color={palette.text} /> : null}
      {icon ? <Ionicons name={icon} size={ICON_SIZE} color={palette.text} /> : null}
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    height: BADGE_HEIGHT,
    borderRadius: radius.xs,
    paddingHorizontal: space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    alignSelf: 'flex-start',
  },
  text: {
    ...typeStyles.caption,
    ...font('600'),
  },
});
