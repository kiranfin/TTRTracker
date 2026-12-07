import { StyleSheet } from 'react-native';
import { font } from '@/src/theme/typography';

export const RANK_COLUMN_WIDTH = 52;
export const TTR_COLUMN_WIDTH = 50;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
  },
  // Alles über der Liste: Header, Tabs, Chips, Platzierung. Darunter beginnt die Tabelle.
  listHeader: {
    gap: 16,
    paddingBottom: 16,
  },
  listFooter: {
    gap: 8,
    paddingTop: 12,
    alignItems: 'center',
  },
  section: {
    gap: 8,
  },
  messageCard: {
    padding: 16,
    gap: 12,
  },
  // Tabelle
  listHeaderFrame: {
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  listCell: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  listCellLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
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
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 7,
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
  rankText: {
    ...font('700'),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 12,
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
  placementHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  placementHeadText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  placementRows: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  placementNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  placementActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
  // Filter Button im Header mit Anzahl aktiver Filter
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    ...font('700'),
  },
  removableChip: {
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
