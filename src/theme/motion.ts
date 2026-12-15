import { Easing } from 'react-native-reanimated';

/**
 * Motion tokens of the design system. Reanimated animations (withTiming, withSpring, entering) follow the
 * system setting "reduce motion" on their own, so nothing here needs a manual check.
 */
export const motion = {
  duration: {
    // Press and toggle feedback
    press: 150,
    // Sheets and the segment indicator
    sheet: 250,
    // Content appearing after a load
    entrance: 400,
  },
  // Fast start, soft landing: cubic-bezier(0.2, 0, 0, 1)
  easing: Easing.bezier(0.2, 0, 0, 1),
  // The pill of the tab bar
  spring: { damping: 16, stiffness: 220, mass: 0.7 },
} as const;
