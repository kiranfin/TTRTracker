import { StyleSheet } from 'react-native';
import { radius, space } from '@/src/theme/spacing';

const APP_ICON_SIZE = 56;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[6],
    paddingBottom: space[6],
    gap: space[5],
  },
  hero: {
    gap: space[2],
  },
  appIcon: {
    width: APP_ICON_SIZE,
    height: APP_ICON_SIZE,
    borderRadius: radius.md,
    marginBottom: space[3],
  },
  section: {
    gap: space[2],
  },
  card: {
    padding: space[4],
    gap: space[3],
  },
  footer: {
    paddingHorizontal: space[4],
    paddingTop: space[2],
    gap: space[2],
  },
  disclaimer: {
    textAlign: 'center',
    marginTop: space[1],
  },
});
