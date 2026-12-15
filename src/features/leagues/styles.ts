import { StyleSheet } from 'react-native';
import { radius, size, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

const RANK_BADGE_SIZE = 36;
const ASSOCIATION_BADGE_WIDTH = 48;
// Same pressed look as the scoreboard cards
const PRESSED_OPACITY = 0.92;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[6],
  },
  section: {
    gap: space[2],
  },
  headerBlock: {
    gap: space[2] - 2,
  },
  rankBadge: {
    minWidth: RANK_BADGE_SIZE,
    height: RANK_BADGE_SIZE,
    paddingHorizontal: space[2] - 2,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  associationBadge: {
    width: ASSOCIATION_BADGE_WIDTH,
    height: size.avatar,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankingsCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space[4],
    gap: space[3],
  },
  rankingsCardPressed: {
    opacity: PRESSED_OPACITY,
  },
  rankingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  rankingsHeaderTitle: {
    flex: 1,
  },
  rankingsFigures: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: space[3],
  },
  rankingsFigure: {
    flex: 1,
    gap: space.half,
    paddingRight: space[3],
  },
  rankingsFigureDivided: {
    borderLeftWidth: 1,
    paddingLeft: space[3],
  },
  rankingsEmpty: {
    gap: space[1],
  },
  groupLabel: {
    paddingHorizontal: space[1],
  },
});
