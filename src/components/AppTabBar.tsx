import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { TranslationKey } from '../i18n';
import { useI18n } from '../i18n/I18nProvider';
import { goToTab } from '../navigation/tabs';
import { motion } from '../theme/motion';
import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { hapticSelection } from '../utils/haptics';

// Settings are not a tab (reached through the avatar on Home) but belong to the Home tab.
const items = [
  { labelKey: 'tabs.home', href: '/', icon: 'home-outline', activeIcon: 'home', match: (path: string) => path === '/' || path.startsWith('/settings') || path.startsWith('/changelog') },
  { labelKey: 'tabs.search', href: '/search', icon: 'search-outline', activeIcon: 'search', match: (path: string) => path.startsWith('/search') || path.startsWith('/player') || path.startsWith('/club') },
  { labelKey: 'tabs.leagues', href: '/leagues', icon: 'trophy-outline', activeIcon: 'trophy', match: (path: string) => path.startsWith('/leagues') || path.startsWith('/rankings') || path.startsWith('/region') || path.startsWith('/league') || path.startsWith('/match') || path.startsWith('/team') },
  { labelKey: 'tabs.favorites', href: '/favorites', icon: 'star-outline', activeIcon: 'star', match: (path: string) => path.startsWith('/favorites') },
] as const;

const PILL_WIDTH = 56;
const PILL_HEIGHT = 30;
const BAR_PADDING = 6;
const ITEM_MIN_HEIGHT = 52;

type TabItemProps = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
};

function TabItem({ label, icon, activeIcon, active, onPress }: TabItemProps) {
  const { colors } = useTheme();
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(active ? 1 : 0, motion.spring);
  }, [active, progress]);

  // The pill grows from the center when a tab becomes active.
  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scaleX: 0.55 + 0.45 * progress.value }, { scaleY: 0.75 + 0.25 * progress.value }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <Animated.View
          pointerEvents="none"
          style={[styles.pill, { backgroundColor: colors.accentSoft }, pillStyle]}
        />
        <Ionicons
          name={active ? activeIcon : icon}
          size={size.icon}
          color={active ? colors.accent : colors.inkSubtle}
        />
      </View>

      <Text style={[typeStyles.caption, { color: active ? colors.ink : colors.inkSubtle }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Floating pill tab bar: surface, hairline, raised shadow, accent soft pill behind the active icon. */
export function AppTabBar() {
  const pathname = usePathname();
  const { colors, elevation } = useTheme();
  const { t } = useI18n();

  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.safe}>
      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderColor: colors.line },
          elevation.raised,
        ]}
      >
        {items.map((item) => (
          <TabItem
            key={item.href}
            label={t(item.labelKey as TranslationKey)}
            icon={item.icon as keyof typeof Ionicons.glyphMap}
            activeIcon={item.activeIcon as keyof typeof Ionicons.glyphMap}
            active={item.match(pathname)}
            onPress={() => {
              const active = item.match(pathname);
              if (!active) hapticSelection();
              goToTab(item.href, pathname);
            }}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    flexDirection: 'row',
    marginHorizontal: space[3],
    marginBottom: space[3],
    padding: BAR_PADDING,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  item: {
    flex: 1,
    minHeight: ITEM_MIN_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.half,
  },
  iconWrap: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.full,
  },
  pressed: {
    opacity: 0.72,
  },
});
