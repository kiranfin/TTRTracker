import { StyleSheet } from 'react-native';
import { radius, size, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

const RANK_BADGE_SIZE = 36;
const ASSOCIATION_BADGE_WIDTH = 48;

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
    overflow: 'hidden',
  },
  rankingsStats: {
    flexDirection: 'row',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderTopWidth: 1,
  },
  rankingsStat: {
    flex: 1,
    gap: space.half,
  },
  groupLabel: {
    paddingHorizontal: space[1],
  },
});
