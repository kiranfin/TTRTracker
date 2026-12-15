import { StyleSheet } from 'react-native';
import { radius, space } from '@/src/theme/spacing';

// Room for the floating tab bar below the last section.
const TAB_BAR_CLEARANCE = space[12] * 2 + space[4];
const SIDE_EDGE_WIDTH = 3;
const METRIC_COLUMN_WIDTH = 76;
const LEAD_DOT_SIZE = 6;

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

  players: {
    flexDirection: 'row',
    gap: space[3],
  },
  half: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.md,
    borderWidth: 1,
    borderTopWidth: SIDE_EDGE_WIDTH,
    padding: space[3] + 2,
    gap: space[2],
  },
  halfIdentity: {
    gap: space[1],
  },
  changeHitSlop: {
    top: space[3],
    bottom: space[3],
    left: space[2],
    right: space[2],
  },

  card: {
    padding: space[4],
    gap: space[2] + 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[3],
  },
  chanceTrack: {
    height: space[3],
    flexDirection: 'row',
    gap: space.half,
  },
  chanceSegment: {
    borderRadius: radius.xs,
  },
  chanceLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space[2],
  },

  h2hRecord: {
    paddingBottom: space[1],
  },
  h2hRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  h2hSide: {
    flex: 1,
    gap: space.half,
  },
  h2hSideRight: {
    alignItems: 'flex-end',
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  messageText: {
    flex: 1,
  },

  metricRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space[4],
    gap: space[2],
  },
  metricLabel: {
    flex: 1,
  },
  metricHeaderName: {
    width: METRIC_COLUMN_WIDTH,
    textAlign: 'right',
  },
  metricValueWrap: {
    width: METRIC_COLUMN_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space[1] + 2,
  },
  leadDot: {
    width: LEAD_DOT_SIZE,
    height: LEAD_DOT_SIZE,
    borderRadius: LEAD_DOT_SIZE / 2,
  },
  eventTrailing: {
    alignItems: 'flex-end',
    gap: space.half,
  },
});
