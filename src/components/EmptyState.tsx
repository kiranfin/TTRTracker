import { StyleSheet, Text, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { AppIcon, type AppIconName } from './AppIcon';
import { Button } from './Button';

type EmptyStateProps = {
  icon?: AppIconName;
  title: string;
  subtitle?: string;
  // Optional next step, e.g. "Spieler suchen"
  action?: { label: string; onPress: () => void };
  // error: red icon, used by ErrorState
  tone?: 'neutral' | 'error';
};

const ICON_CIRCLE = 56;
const ICON_SIZE = 24;
const MAX_WIDTH = 360;

/** Centered message for a list or screen without content: icon, title, hint and an optional action. */
export function EmptyState({ icon = 'information-circle-outline', title, subtitle, action, tone = 'neutral' }: EmptyStateProps) {
  const { colors } = useTheme();
  const error = tone === 'error';

  return (
    <View style={styles.wrap}>
      <View style={[styles.iconWrap, { backgroundColor: error ? colors.negativeSoft : colors.surfaceSunken }]}>
        <AppIcon name={icon} size={ICON_SIZE} color={error ? colors.negative : colors.inkMuted} />
      </View>

      <Text accessibilityRole="header" style={[typeStyles.h5, styles.text, { color: colors.ink }]}>
        {title}
      </Text>

      {subtitle ? <Text style={[typeStyles.body, styles.text, { color: colors.inkMuted }]}>{subtitle}</Text> : null}

      {action ? (
        <Button variant="secondary" onPress={action.onPress} style={styles.action}>
          {action.label}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    alignItems: 'center',
    paddingVertical: space[8],
    paddingHorizontal: space[6],
    gap: space[2],
  },
  iconWrap: {
    width: ICON_CIRCLE,
    height: ICON_CIRCLE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[2],
  },
  text: {
    textAlign: 'center',
  },
  action: {
    marginTop: space[3],
  },
});
