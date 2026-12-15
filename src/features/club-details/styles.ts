import { StyleSheet } from 'react-native';
import { radius, size, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

export const CLUB_LOGO_SIZE = 64;
const RANK_TILE_SIZE = 40;
export const SHEET_ICON_SIZE = 32;

export const styles = StyleSheet.create({
    content: {
        paddingHorizontal: space[4],
        paddingTop: space[1],
        paddingBottom: TAB_BAR_CLEARANCE,
        gap: space[5],
    },
    stack: {
        gap: space[3],
    },
    filterRow: {
        flexDirection: 'row',
        gap: space[3],
    },
    dateInputBlock: {
        flex: 1,
        gap: space[1] + space.half,
    },
    filterButtonRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: space[3],
    },
    dateButton: {
        minHeight: size.touch,
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: space[3],
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[2],
    },
    dateButtonText: {
        flex: 1,
    },
    clubHead: {
        gap: space[3],
    },
    clubIdentity: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[4],
    },
    clubHeadText: {
        flex: 1,
        minWidth: 0,
        gap: space.half,
    },
    badgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space[2],
    },
    sheetBody: {
        gap: space[5],
    },
    sheetSection: {
        gap: space[2],
    },
    sheetNote: {
        paddingHorizontal: space[1],
    },
    rankBlock: {
        alignItems: 'flex-end',
        gap: space.half,
    },
    teamTrailing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
    },
    rankTile: {
        width: RANK_TILE_SIZE,
        height: RANK_TILE_SIZE,
        borderRadius: radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
    },
    playerTrailing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
    },
    contactButtons: {
        flexDirection: 'row',
        gap: space[1],
    },
    periodBody: {
        gap: space[4],
        paddingBottom: space[3],
    },
    periodButton: {
        flex: 1,
    },
    dayGroup: {
        gap: space[2],
    },
    dayLabel: {
        paddingHorizontal: space[1],
    },
});
