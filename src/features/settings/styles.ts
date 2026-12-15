import { StyleSheet } from 'react-native';
import { radius, size, space } from '@/src/theme/spacing';
import { typeStyles } from '@/src/theme/typography';

const BACKGROUND_PREVIEW_HEIGHT = 148;

/** Styles shared by the settings sheets. The screen sections own their own styles. */
export const styles = StyleSheet.create({
  sheetBody: {
    gap: space[3],
    paddingBottom: space[3],
  },
  twoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[3],
  },
  halfButton: {
    flex: 1,
    minHeight: size.touch,
  },
  backendText: {
    ...typeStyles.bodySm,
  },

  backgroundPreview: {
    height: BACKGROUND_PREVIEW_HEIGHT,
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  backgroundPreviewImage: {
    flex: 1,
  },
  backgroundPreviewOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    padding: space[4],
  },
  backgroundPreviewEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    padding: space[4],
  },
  backgroundPreviewTitle: {
    ...typeStyles.h6,
    textAlign: 'center',
  },
  backgroundPreviewMeta: {
    ...typeStyles.caption,
    textAlign: 'center',
  },

  statusBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space[3],
    gap: space[2],
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  statusTitle: {
    ...typeStyles.h6,
  },
  grantList: {
    gap: space[3],
  },
  grantItem: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space[3],
    gap: space[3],
  },
  grantInfo: {
    gap: space.half,
  },
  grantTitle: {
    ...typeStyles.h6,
  },
  grantSubtitle: {
    ...typeStyles.caption,
  },
  savedBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    paddingVertical: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  savedBoxText: {
    flex: 1,
    minWidth: 0,
  },
  savedBoxTitle: {
    ...typeStyles.label,
  },
  savedBoxMeta: {
    marginTop: space.half,
    ...typeStyles.caption,
  },
  debugLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space[3],
  },
  debugLabel: {
    flexShrink: 1,
  },
  debugValue: {
    flex: 1,
    textAlign: 'right',
  },
});
