import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { AccessibilityRole, AccessibilityState, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';

type ListRowProps = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
  // Highlighted row (accent soft), e.g. the current choice in a picker
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
};

const CHEVRON_SIZE = 18;
// Long hints ("connect myTischtennis first") wrap instead of being cut off
const SUBTITLE_LINES = 2;

/** List row: at least 60 px high, title with optional subtitle, leading and trailing slots. */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  chevron,
  destructive,
  selected,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  style,
}: ListRowProps) {
  const { colors } = useTheme();
  const showChevron = chevron ?? Boolean(onPress);
  const restColor = selected ? colors.accentSoft : 'transparent';

  const content = (
    <>
      {leading ? <View style={styles.leading}>{leading}</View> : null}

      <View style={styles.main}>
        <Text style={[typeStyles.bodyStrong, { color: destructive ? colors.negative : colors.ink }]} numberOfLines={1}>
          {title}
        </Text>

        {subtitle ? (
          <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={SUBTITLE_LINES}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}

      {showChevron ? <Ionicons name="chevron-forward" size={CHEVRON_SIZE} color={colors.inkSubtle} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, { backgroundColor: restColor }, style]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={accessibilityState ?? { selected: Boolean(selected) }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceSunken : restColor }, style]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.row,
    paddingHorizontal: space[4],
    paddingVertical: space[3] - 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
});
