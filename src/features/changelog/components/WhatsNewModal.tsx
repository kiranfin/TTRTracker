import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { useWhatsNew } from '../useWhatsNew';
import { ReleaseCard } from './ReleaseCard';

// Kommt nach einem Update genau einmal. Schließen, Zurück oder Tippen daneben zählt als gesehen.
export function WhatsNewModal() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { releases, visible, dismiss } = useWhatsNew();

  return (
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
        <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <Pressable style={styles.backdrop} onPress={dismiss} />

          <View style={[styles.dialog, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.hero}>
              <View style={[styles.heroIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="sparkles-outline" size={26} color={colors.primary} />
              </View>
              <Text style={[typography.title, styles.center, { color: colors.text }]}>{t('changelog.whatsNewTitle')}</Text>
              <Text style={[typography.meta, styles.center, { color: colors.mutedText }]}>{t('changelog.whatsNewSubtitle')}</Text>
            </View>

            <ScrollView style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {releases.map((release) => (
                  <ReleaseCard key={release.version} release={release} plain={releases.length === 1} />
              ))}
            </ScrollView>

            <Button onPress={dismiss}>{t('changelog.whatsNewContinue')}</Button>
          </View>
        </View>
      </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    maxHeight: '100%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  hero: {
    alignItems: 'center',
    gap: 6,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  center: {
    textAlign: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  list: {
    gap: 12,
  },
});
