import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { IconButton } from './IconButton';

type BackButtonProps = {
  onPress?: () => void;
};

const BACK_ICON_SIZE = 24;
// The chevron sits flush with the screen margin, the touch target reaches past it.
const BACK_OFFSET = -10;

/** Bare chevron without a frame, flush with the content on the left. */
export function BackButton({ onPress }: BackButtonProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={onPress ?? (() => router.back())}
      style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Ionicons name="chevron-back" size={BACK_ICON_SIZE} color={colors.ink} />
    </Pressable>
  );
}

type ScreenHeaderProps = {
  title?: string;
  onBack?: () => void;
  hideBack?: boolean;
  right?: ReactNode;
  // large: h1 title for tab roots. compact: back button and a 17 px title for detail screens.
  // Default: large without a back button, compact with one.
  variant?: 'large' | 'compact';
};

export function ScreenHeader({ title, onBack, hideBack, right, variant }: ScreenHeaderProps) {
  const { colors } = useTheme();
  const large = (variant ?? (hideBack ? 'large' : 'compact')) === 'large';

  return (
    <View style={styles.row}>
      {hideBack ? null : <BackButton onPress={onBack} />}

      <View style={styles.titleWrap}>
        {title ? (
          <Text
            accessibilityRole="header"
            style={[large ? typeStyles.h1 : typeStyles.h5, { color: colors.ink }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : null}
      </View>

      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

type HeaderIconButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
};

/** Round tonal 44 px button on the right of a header (e.g. the star on profile and league). */
export function HeaderIconButton({ icon, accessibilityLabel, onPress, color }: HeaderIconButtonProps) {
  return <IconButton tonal icon={icon} accessibilityLabel={accessibilityLabel} onPress={onPress} color={color} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: size.touch,
  },
  backButton: {
    width: size.touch,
    height: size.touch,
    marginLeft: BACK_OFFSET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
});
