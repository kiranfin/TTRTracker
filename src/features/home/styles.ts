import { StyleSheet } from 'react-native';
import { size, space } from '@/src/theme/spacing';

// Room for the floating tab bar below the last section.
const TAB_BAR_CLEARANCE = space[12] * 2 + space[4];

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[6],
  },
  section: {
    gap: space[2],
  },

  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  headerDate: {
    flex: 1,
  },

  messageCard: {
    padding: space[4] + 2,
    gap: space[3],
  },
  messageText: {
    gap: space[1],
  },
  findIcon: {
    width: size.avatar + space[2],
    height: size.avatar + space[2],
    borderRadius: size.avatar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineMessage: {
    padding: space[4],
    gap: space[3],
  },

  clubCard: {
    overflow: 'hidden',
  },
  groupLabel: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[1],
  },
  groupDivider: {
    borderTopWidth: 1,
    marginTop: space[2],
  },
  profileLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.half,
  },
});
