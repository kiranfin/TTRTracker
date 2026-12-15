import { StyleSheet } from 'react-native';
import { radius, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

export const TEAM_LOGO_SIZE = 56;
export const INFO_ICON_SIZE = 32;
const POSITION_BADGE_SIZE = 36;
const TEAM_PHOTO_ASPECT_RATIO = 16 / 9;

export const styles = StyleSheet.create({
    content: {
        paddingHorizontal: space[4],
        paddingTop: space[1],
        paddingBottom: TAB_BAR_CLEARANCE,
        gap: space[5],
    },
    stack: {
        gap: space[5],
    },
    section: {
        gap: space[2],
    },
    teamHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[4],
    },
    teamHeadText: {
        flex: 1,
        minWidth: 0,
        gap: space[1],
    },
    headLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[1],
        alignSelf: 'flex-start',
        maxWidth: '100%',
        minHeight: space[6],
    },
    headLinkText: {
        flexShrink: 1,
    },
    imageCard: {
        overflow: 'hidden',
    },
    teamImage: {
        width: '100%',
        aspectRatio: TEAM_PHOTO_ASPECT_RATIO,
    },
    emptyCard: {
        padding: space[4],
    },
    infoRow: {
        minHeight: space[12] + space[2],
        paddingHorizontal: space[4],
        paddingVertical: space[2] + 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
    },
    infoContent: {
        flex: 1,
        minWidth: 0,
        gap: space.half,
    },
    positionBadge: {
        minWidth: POSITION_BADGE_SIZE,
        height: POSITION_BADGE_SIZE,
        paddingHorizontal: space[2] - 2,
        borderRadius: radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
    },
    valueBlock: {
        alignItems: 'flex-end',
        gap: space.half,
    },
});
