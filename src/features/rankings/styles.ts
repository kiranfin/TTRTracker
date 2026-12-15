import { StyleSheet } from 'react-native';
import { radius, size, space } from '@/src/theme/spacing';

export const RANK_COLUMN_WIDTH = 52;
export const TTR_COLUMN_WIDTH = 50;

// Room for the floating tab bar below the last row.
const TAB_BAR_CLEARANCE = space[12] * 2 + space[4];

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  // Everything above the list: header, tabs, chips, placement. The table starts below.
  listHeader: {
    gap: space[4],
    paddingBottom: space[4],
  },
  listFooter: {
    gap: space[2],
    paddingTop: space[3],
    alignItems: 'center',
  },
  // Table
  listHeaderFrame: {
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    overflow: 'hidden',
  },
  listCell: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  listCellLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[2] + 2,
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: size.touch + space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  rankCell: {
    width: RANK_COLUMN_WIDTH,
  },
  playerCell: {
    flex: 1,
    minWidth: 0,
  },
  ttrCell: {
    width: TTR_COLUMN_WIDTH,
    textAlign: 'right',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: space[4],
  },
  // Filter sheet
  filterGroup: {
    gap: space[2],
    marginBottom: space[4],
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  yearRow: {
    flexDirection: 'row',
    gap: space[3],
  },
  yearField: {
    flex: 1,
  },
  removableChip: {
    height: size.controlSm,
    borderRadius: radius.full,
    paddingLeft: space[3] + 2,
    paddingRight: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] - 2,
  },
  // Placement
  placementCard: {
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  placementHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3] + 2,
  },
  placementHeadText: {
    flex: 1,
    minWidth: 0,
    gap: space.half,
  },
  placementHeadTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space[3],
  },
  placementRows: {
    borderTopWidth: 1,
  },
  placementNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3] - 2,
    paddingHorizontal: space[4],
    paddingVertical: space[3] + 2,
  },
  placementNoteText: {
    flex: 1,
    gap: space[2] - 2,
    alignItems: 'flex-start',
  },
  placementActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderTopWidth: 1,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] - 2,
    minHeight: size.controlSm,
  },
});
