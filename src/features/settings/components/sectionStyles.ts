import { StyleSheet } from 'react-native';
import { space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

/** Layout of the settings screen: the scroll content and the spacing inside a section. */
export const sectionStyles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[5],
  },
  section: {
    gap: space[2],
  },
  hint: {
    paddingHorizontal: space[1],
  },
  segment: {
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
});
