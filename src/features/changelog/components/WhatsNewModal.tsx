import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { useWhatsNew } from '../useWhatsNew';
import { getAppVersion } from '../utils';

// Mehr als das wirkt schon wie ein Text zum Lesen. Der Rest steht unter "Alle Änderungen".
const MAX_ITEMS = 4;

// Kleiner Hinweis nach einem Update, genau einmal. Zeigt nur die neuen Features, alles andere steht im Changelog.
// Schließen, Zurück oder Tippen daneben zählt als gesehen.
export function WhatsNewModal() {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const { releases, visible, dismiss } = useWhatsNew();

  const allItems = releases.flatMap((release) => release.items);
  const newItems = allItems.filter((item) => item.type === 'new');
  // Hat ein Update keine neuen Features, kommen eben die Verbesserungen und Fixes.
  const shown = (newItems.length > 0 ? newItems : allItems).slice(0, MAX_ITEMS);
  const version = releases[0]?.version ?? getAppVersion();

  function openChangelog() {
    dismiss();
    router.push('/changelog' as Href);
  }

  return (
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
        <View style={styles.root}>
          <Pressable style={styles.backdrop} onPress={dismiss} />

          <View style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.header}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
              </View>
              <Text style={[typography.section, { color: colors.text }]}>{t('changelog.whatsNewTitle', { version })}</Text>
            </View>

            <View style={styles.list}>
              {shown.map((item, index) => (
                  <View key={index} style={styles.bullet}>
                    <Text style={[typography.body, styles.dot, { color: colors.mutedText }]}>•</Text>
                    <Text style={[typography.body, styles.bulletText, { color: colors.text }]}>
                      {language === 'de' ? item.de : item.en}
                    </Text>
                  </View>
              ))}
            </View>

            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={openChangelog} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
                <Text style={[typography.metaStrong, { color: colors.primary }]}>{t('changelog.whatsNewAll')}</Text>
              </Pressable>
              <Pressable
                  accessibilityRole="button"
                  onPress={dismiss}
                  style={({ pressed }) => [styles.okButton, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={[typography.metaStrong, { color: colors.primaryForeground }]}>{t('changelog.whatsNewContinue')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: 4,
  },
  bullet: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 10,
  },
  bulletText: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  okButton: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
