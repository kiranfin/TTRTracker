import { StyleSheet } from 'react-native';
import { radius, size, space } from '@/src/theme/spacing';

const CALENDAR_MAX_WIDTH = 390;
const WEEKDAYS_PER_WEEK = 7;
const DAY_HEIGHT = 38;

/** Layout of the date picker dialog used by the schedule period sheet. */
export const calendarStyles = StyleSheet.create({
    overlay: {
        flex: 1,
        padding: space[4],
        alignItems: 'center',
        justifyContent: 'center',
    },
    sheet: {
        width: '100%',
        maxWidth: CALENDAR_MAX_WIDTH,
        borderRadius: radius.xl,
        borderWidth: 1,
        padding: space[4],
        gap: space[4],
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
    },
    monthRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space[3],
    },
    monthText: {
        flex: 1,
        textAlign: 'center',
        textTransform: 'capitalize',
    },
    weekdayRow: {
        flexDirection: 'row',
    },
    weekdayText: {
        flex: 1,
        textAlign: 'center',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: space[1],
    },
    daySlot: {
        width: `${100 / WEEKDAYS_PER_WEEK}%`,
        height: DAY_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayButton: {
        borderRadius: radius.sm,
        borderWidth: 1,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: space[3],
    },
    footerButton: {
        minWidth: size.touch * 2,
    },
});
