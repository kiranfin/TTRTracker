import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { LegalView } from '@/src/features/legal/components';
import type { LegalPage } from '@/src/features/legal/content';
import { useI18n } from '@/src/i18n/I18nProvider';

const PAGES: LegalPage[] = ['imprint', 'privacy', 'notice'];

export default function LegalScreen() {
  const { t } = useI18n();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const initialPage = PAGES.find((candidate) => candidate === page);

  return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader title={t('legal.title')} />
          <LegalView initialPage={initialPage} />
        </ScrollView>
      </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 16,
  },
});
