import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n/I18nProvider';
import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';
import { Button } from './Button';

export type AppDialogButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

export type AppDialogOptions = {
  cancelable?: boolean;
  onDismiss?: () => void;
};

type DialogRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: AppDialogButton[];
  options: AppDialogOptions;
};

// Same signature as Alert.alert, so callers can switch without changes.
// The dialog is drawn by the AppDialogHost, which is mounted once in the root layout.
const queue: DialogRequest[] = [];
const listeners = new Set<() => void>();
let nextId = 1;

function notify() {
  listeners.forEach((listener) => listener());
}

export function appAlert(
    title: string,
    message?: string,
    buttons?: AppDialogButton[],
    options?: AppDialogOptions,
) {
  queue.push({
    id: nextId++,
    title,
    message: message || undefined,
    buttons: buttons && buttons.length > 0 ? buttons : [],
    options: options ?? {},
  });
  notify();
}

export function AppDialogHost() {
  const { colors, elevation } = useTheme();
  const { t } = useI18n();
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((value) => value + 1);

    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }, []);

  const current = queue[0] ?? null;

  const close = useCallback((after?: () => void) => {
    queue.shift();
    notify();
    // Run only after closing, so a follow-up dialog moves up cleanly.
    after?.();
  }, []);

  const buttons: AppDialogButton[] = current
      ? current.buttons.length > 0
          ? current.buttons
          : [{ text: t('common.ok') }]
      : [];

  const cancelButton = buttons.find((button) => button.style === 'cancel');
  // The back key and a tap outside close the dialog when there is nothing to decide (only OK) or a
  // cancel button exists. The caller can override this with cancelable.
  const cancelable = current
      ? (current.options.cancelable ?? (buttons.length === 1 || Boolean(cancelButton)))
      : false;

  const dismiss = () => {
    if (!current || !cancelable) return;

    close(() => {
      if (cancelButton?.onPress) cancelButton.onPress();
      else current.options.onDismiss?.();
    });
  };

  // Two buttons sit side by side, more buttons or very long texts are stacked.
  const stacked = buttons.length > 2 || buttons.some((button) => button.text.length > 18);

  // With two buttons, cancel is on the left and the main button on the right.
  const ordered = stacked
      ? [...buttons].sort((a, b) => Number(a.style === 'cancel') - Number(b.style === 'cancel'))
      : [...buttons].sort((a, b) => Number(b.style === 'cancel') - Number(a.style === 'cancel'));

  const primaryIndex = ordered.findIndex((button) => button.style !== 'cancel');

  return (
      <Modal
          visible={Boolean(current)}
          transparent
          animationType="fade"
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={dismiss}
      >
        {current ? (
            <View style={styles.root}>
              <Pressable
                  style={[styles.backdrop, { backgroundColor: colors.scrim }]}
                  onPress={dismiss}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
              />

              <View
                  accessibilityViewIsModal
                  style={[styles.card, elevation.overlay, { backgroundColor: colors.surface }]}
              >
                <Text style={[typeStyles.h5, { color: colors.ink }]} accessibilityRole="header">
                  {current.title}
                </Text>

                {current.message ? (
                    <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{current.message}</Text>
                ) : null}

                <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
                  {ordered.map((button, index) => (
                      <Button
                          key={`${button.text}-${index}`}
                          variant={getButtonVariant(button.style, index === primaryIndex)}
                          style={stacked ? undefined : styles.buttonInline}
                          onPress={() => close(button.onPress)}
                      >
                        {button.text}
                      </Button>
                  ))}
                </View>
              </View>
            </View>
        ) : null}
      </Modal>
  );
}

/** Destructive stays red, the main button is the accent button, everything else is quiet. */
function getButtonVariant(style: AppDialogButton['style'], isPrimary: boolean) {
  if (style === 'destructive') return 'destructive';
  if (style === 'cancel') return 'outline';

  return isPrimary ? 'primary' : 'secondary';
}

const DIALOG_MAX_WIDTH = 380;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[6],
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    width: '100%',
    maxWidth: DIALOG_MAX_WIDTH,
    borderRadius: radius.lg,
    paddingHorizontal: space[5],
    paddingTop: space[6],
    paddingBottom: space[5],
    gap: space[2] - 2,
  },
  buttons: {
    flexDirection: 'row',
    gap: space[3] - 2,
    marginTop: space[4],
  },
  buttonsStacked: {
    flexDirection: 'column',
  },
  buttonInline: {
    flex: 1,
  },
});
