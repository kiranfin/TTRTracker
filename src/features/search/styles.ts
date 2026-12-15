import { StyleSheet } from 'react-native';
import { size, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[4],
  },
  section: {
    gap: space[2],
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  showAllRow: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2] - 2,
  },
});
