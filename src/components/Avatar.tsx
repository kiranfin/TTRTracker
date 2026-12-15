import { StyleSheet, Text, View } from 'react-native';

import { size as sizes } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { displayText } from '../theme/typography';
import { getInitials } from '../utils/initials';
import { AppIcon, type AppIconName } from './AppIcon';

// The home screen widgets need the initials without React, so the function lives in utils/initials.
export { getInitials };

type AvatarProps = {
  name?: string | null;
  icon?: AppIconName;
  size?: number;
  shape?: 'round' | 'square';
  // accent: accent soft (own profile, default for icons), neutral: sunken grey (people in lists),
  // club: surface with hairline (club fallback), primary: filled accent
  tone?: 'neutral' | 'accent' | 'club' | 'primary';
};

const INITIALS_SCALE = 0.375;
const ICON_SCALE = 0.48;
const SQUARE_RADIUS_SCALE = 0.25;

export function Avatar({ name, icon, size = sizes.avatar, shape = 'round', tone }: AvatarProps) {
  const { colors } = useTheme();
  const initials = getInitials(name);
  const showIcon = Boolean(icon) || !initials;
  const resolvedTone = tone ?? (showIcon ? 'accent' : 'neutral');

  const palette = {
    primary: { background: colors.accent, foreground: colors.onAccent, border: colors.accent },
    accent: { background: colors.accentSoft, foreground: colors.accentInk, border: colors.accentSoft },
    club: { background: colors.surface, foreground: colors.inkMuted, border: colors.line },
    neutral: { background: colors.surfaceSunken, foreground: colors.inkMuted, border: colors.surfaceSunken },
  }[resolvedTone];

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: shape === 'round' ? size / 2 : Math.round(size * SQUARE_RADIUS_SCALE),
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      {showIcon ? (
        <AppIcon name={icon ?? 'person-outline'} size={Math.round(size * ICON_SCALE)} color={palette.foreground} />
      ) : (
        <Text style={[displayText(Math.round(size * INITIALS_SCALE)), { color: palette.foreground }]}>
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
