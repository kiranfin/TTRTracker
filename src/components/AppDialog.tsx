import { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n/I18nProvider';
import { useTheme } from '../theme/ThemeProvider';
import { font } from '../theme/typography';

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

// Gleiche Signatur wie Alert.alert, damit die Aufrufer ohne Umbau wechseln können.
// Der Dialog wird vom AppDialogHost gezeichnet, der einmal im Root Layout hängt.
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
  const { colors } = useTheme();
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
    // Erst nach dem Schließen ausführen, damit ein Folgedialog sauber nachrückt.
    after?.();
  }, []);

  const buttons: AppDialogButton[] = current
      ? current.buttons.length > 0
          ? current.buttons
          : [{ text: t('common.ok') }]
      : [];

  const cancelButton = buttons.find((button) => button.style === 'cancel');
  // Zurück Taste und Tippen daneben schließen den Dialog, wenn es nichts zu entscheiden gibt
  // (nur OK) oder ein Abbrechen Knopf da ist. Der Aufrufer kann es mit cancelable überstimmen.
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

  // Zwei Knöpfe stehen nebeneinander, bei mehr oder sehr langen Texten untereinander.
  const stacked = buttons.length > 2 || buttons.some((button) => button.text.length > 18);

  // Der Abbrechen Knopf steht bei zwei Knöpfen links, der Hauptknopf rechts.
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
              <Pressable style={styles.backdrop} onPress={dismiss} accessibilityElementsHidden importantForAccessibility="no" />

              <View
                  accessibilityViewIsModal
                  style={[
                    styles.card,
                    { backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadow },
                  ]}
              >
                <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
                  {current.title}
                </Text>

                {current.message ? (
                    <Text style={[styles.message, { color: colors.mutedText }]}>{current.message}</Text>
                ) : null}

                <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
                  {ordered.map((button, index) => {
                    const isCancel = button.style === 'cancel';
                    const isDestructive = button.style === 'destructive';
                    const isPrimary = index === primaryIndex;

                    const backgroundColor = isDestructive
                        ? colors.destructive
                        : isPrimary
                            ? colors.primary
                            : colors.soft;

                    const textColor = isDestructive || isPrimary ? colors.primaryForeground : colors.text;

                    return (
                        <Pressable
                            key={`${button.text}-${index}`}
                            accessibilityRole="button"
                            onPress={() => close(button.onPress)}
                            style={({ pressed }) => [
                              styles.button,
                              stacked ? null : styles.buttonInline,
                              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                              {
                                backgroundColor,
                                borderColor: isCancel ? colors.border : backgroundColor,
                                opacity: pressed ? 0.78 : 1,
                              },
                            ]}
                        >
                          <Text style={[styles.buttonText, { color: textColor }]} numberOfLines={1}>
                            {button.text}
                          </Text>
                        </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
        ) : null}
      </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    gap: 8,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 16,
  },
  title: {
    fontSize: 19,
    lineHeight: 25,
    ...font('800'),
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    ...font('500'),
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  buttonsStacked: {
    flexDirection: 'column',
  },
  button: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInline: {
    flex: 1,
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 20,
    ...font('700'),
  },
});
