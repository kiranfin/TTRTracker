import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';
import { useI18n } from '../i18n/I18nProvider';
import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';

type BottomSheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  headerRight?: ReactNode;
};

const HANDLE_WIDTH = 36;
const HANDLE_HEIGHT = 5;
const MAX_HEIGHT = '86%';
const CLOSE_ICON_SIZE = 22;

/** Modal sheet from the bottom: surface, large top radius, overlay shadow, dimmed backdrop. */
export function BottomSheet({ visible, title, onClose, children, headerRight }: BottomSheetProps) {
  const { colors, elevation } = useTheme();
  const { t } = useI18n();

  const insets = useSafeAreaInsets();
  const { ref, overlap } = useKeyboardOverlap();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View ref={ref} style={[styles.root, { paddingBottom: overlap }]}>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.backdrop, { backgroundColor: colors.scrim }]}
          onPress={onClose}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            elevation.overlay,
            {
              backgroundColor: colors.surface,
              paddingBottom: space[6] + (overlap > 0 ? 0 : insets.bottom),
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: colors.line }]} />
          </View>

          <View style={styles.header}>
            <Text accessibilityRole="header" style={[typeStyles.h4, styles.title, { color: colors.ink }]} numberOfLines={2}>
              {title}
            </Text>

            <View style={styles.headerActions}>
              {headerRight}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                onPress={onClose}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={CLOSE_ICON_SIZE} color={colors.inkMuted} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    maxHeight: MAX_HEIGHT,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space[4],
    paddingTop: space[2],
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: space[3],
  },
  handle: {
    width: HANDLE_WIDTH,
    height: HANDLE_HEIGHT,
    borderRadius: radius.full,
  },
  header: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingBottom: space[2],
  },
  title: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  closeButton: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingBottom: space[2],
  },
});
