import type { ViewStyle } from 'react-native';

/** Spacing scale of the design system (px). `space[4]` is the screen margin and card padding. */
export const space = {
  half: 2,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  full: 999,
} as const;

export const size = {
  touch: 44,
  controlSm: 36,
  row: 60,
  avatar: 40,
  icon: 22,
} as const;

// Bottom padding of a scrolling tab screen, so the last row clears the floating tab bar.
export const TAB_BAR_CLEARANCE = space[12] * 2 + space[4];

// Minimum size of a touch target (pt)
export const MIN_TOUCH = size.touch;

/** Previous spacing names, mapped to the closest step of `space`. Phase 5 of the design migration removes them. */
export const spacing = {
  xs: space[1],
  sm: space[2],
  md: space[3],
  lg: space[4],
  xl: space[5],
  xxl: space[6],
} as const;

type Elevation = { raised: ViewStyle; overlay: ViewStyle };

// Shadow colors are the base colors of the design system's shadow tokens: ink in light, black in dark.
const LIGHT_SHADOW = '#0d1626';
const DARK_SHADOW = '#000000';

const lightElevation: Elevation = {
  raised: {
    shadowColor: LIGHT_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  overlay: {
    shadowColor: LIGHT_SHADOW,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 16,
  },
};

const darkElevation: Elevation = {
  // The design system has no raised shadow in dark, the hairline and surface steps carry it.
  raised: {},
  overlay: {
    shadowColor: DARK_SHADOW,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.55,
    shadowRadius: 32,
    elevation: 16,
  },
};

/** `raised`: scoreboard and floating tab bar. `overlay`: dialogs, sheets, menus, toasts. */
export function getElevation(isDark: boolean): Elevation {
  return isDark ? darkElevation : lightElevation;
}
