import { StyleSheet } from 'react-native';
import { radius, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

const HERO_HEIGHT = 220;
const PRICE_VALUE_MAX_WIDTH = 160;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[5],
  },
  section: {
    gap: space[2],
  },
  hero: {
    gap: space[3],
  },
  heroImage: {
    width: '100%',
    height: HERO_HEIGHT,
    borderRadius: radius.lg,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  actions: {
    gap: space[2],
  },
  priceValue: {
    maxWidth: PRICE_VALUE_MAX_WIDTH,
    textAlign: 'right',
  },
});
