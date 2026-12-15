import { StyleSheet } from 'react-native';
import { radius, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';
import { font } from '@/src/theme/typography';

// Date block width (48) plus its gaps: matches and notes inside an expanded entry line up with the entry title.
const HISTORY_INDENT = space[4] + 48 + space[3];

// The record bar on the profile: wins and losses as two rounded parts with a small gap
const RECORD_BAR_HEIGHT = 10;
const RECORD_BAR_GAP = 3;

export const styles = StyleSheet.create({
    content: {
        paddingHorizontal: space[4],
        paddingTop: space[1],
        paddingBottom: TAB_BAR_CLEARANCE,
        gap: space[5],
    },
    strong: {
        ...font('600'),
    },

    profileHead: {
        gap: space[3],
    },
    profileIdentity: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3] + 2,
    },
    profileIdentityText: {
        flex: 1,
        minWidth: 0,
        gap: space[1],
    },
    clubLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[1],
        alignSelf: 'flex-start',
    },
    clubLinkText: {
        flexShrink: 1,
    },
    claimLink: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: space[2] - 2,
        alignSelf: 'flex-start',
    },
    badgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space[2],
    },
    rankPanel: {
        paddingHorizontal: space[3] + 2,
        paddingVertical: space[2],
    },
    rankPanelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
        minHeight: 36,
    },
    rankPanelLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[1],
        alignSelf: 'flex-start',
        minHeight: 36,
    },

    figures: {
        gap: space[4],
    },
    figurePair: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderBottomWidth: 1,
        paddingVertical: space[3],
    },
    figure: {
        flex: 1,
        minWidth: 0,
        gap: space.half,
    },
    figureFirst: {
        paddingRight: space[4],
    },
    figureDivided: {
        borderLeftWidth: 1,
        paddingLeft: space[4],
    },
    record: {
        gap: space[2],
    },
    recordHead: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: space[3],
    },
    recordBar: {
        flexDirection: 'row',
        gap: RECORD_BAR_GAP,
        height: RECORD_BAR_HEIGHT,
    },
    recordPart: {
        borderRadius: radius.full,
    },

    chartCard: {
        padding: space[4],
        gap: space[3] + 2,
    },
    chartHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
    },
    chartEmpty: {
        minHeight: 96,
        alignItems: 'center',
        justifyContent: 'center',
    },
    lineChartWrap: {
        gap: space.half,
    },
    axisRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },

    historySection: {
        gap: space[3],
    },
    historyHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
    },
    historyHeaderText: {
        flex: 1,
    },
    historyReset: {
        minHeight: 44,
        justifyContent: 'center',
    },
    leagueFilterRow: {
        flexDirection: 'row',
    },
    leagueSheetBody: {
        gap: space[3],
    },
    leagueOptionTrailing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
    },
    leagueOptionCount: {
        fontVariant: ['tabular-nums'],
    },
    monthGroup: {
        gap: space[2],
        marginTop: space[1],
    },
    historyRowTrailing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
    },
    historyRowScore: {
        minWidth: 44,
        alignItems: 'flex-end',
        gap: 1,
    },
    historyExpanded: {
        paddingBottom: space[2],
    },
    historyExpandedText: {
        paddingLeft: HISTORY_INDENT,
        paddingRight: space[4],
    },
    matchDetailCard: {
        paddingLeft: space[4],
        paddingRight: space[4],
        paddingVertical: space[2],
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
    },
    matchDetailMarker: {
        // Same width as the date block, so the result markers line up under it.
        width: 48,
        alignItems: 'center',
    },
    matchDetailMain: {
        flex: 1,
        minWidth: 0,
        gap: space.half,
    },
    reportLink: {
        alignSelf: 'flex-start',
        paddingVertical: space[1],
    },
});
