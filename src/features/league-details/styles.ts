import { StyleSheet } from 'react-native';
import { space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

export const styles = StyleSheet.create({
    content: {
        paddingHorizontal: space[4],
        paddingTop: space[1],
        paddingBottom: TAB_BAR_CLEARANCE,
        gap: space[4],
    },
    stack: {
        gap: space[3],
    },
    leagueHeadText: {
        gap: space[1],
    },
});
