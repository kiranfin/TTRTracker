import { StyleSheet } from 'react-native';
import { font } from '@/src/theme/typography';

export const RANK_COLUMN_WIDTH = 52;
export const TTR_COLUMN_WIDTH = 50;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 16,
  },
  section: {
    gap: 8,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  messageCard: {
    padding: 16,
    gap: 12,
  },
  // Tabelle
  table: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rankCell: {
    width: RANK_COLUMN_WIDTH,
  },
  playerCell: {
    flex: 1.35,
    minWidth: 0,
  },
  clubCell: {
    flex: 1,
    minWidth: 0,
  },
  ttrCell: {
    width: TTR_COLUMN_WIDTH,
    textAlign: 'right',
  },
  rankText: {
    ...font('700'),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 12,
  },
  // Pager
  pager: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pagerButton: {
    minWidth: 40,
    height: 40,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerGap: {
    minWidth: 20,
    textAlign: 'center',
  },
  // Filter
  filterGroup: {
    gap: 8,
    marginBottom: 16,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  yearRow: {
    flexDirection: 'row',
    gap: 12,
  },
  yearField: {
    flex: 1,
    gap: 4,
  },
  yearInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    ...font('600'),
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Platzierung
  placementCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  placementNote: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  jumpButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
