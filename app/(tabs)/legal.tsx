import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { LegalView } from '@/src/features/legal/components';
import type { LegalPage } from '@/src/features/legal/content';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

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
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[4],
  },
});
