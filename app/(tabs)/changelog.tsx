import { ScrollView, StyleSheet } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { ReleaseCard } from '../../src/features/changelog/components';
import { getAppVersion, getVisibleReleases } from '../../src/features/changelog/utils';

export default function ChangelogScreen() {
  const { t } = useI18n();
  const appVersion = getAppVersion();
  const releases = getVisibleReleases(appVersion);

  return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader title={t('changelog.title')} />
          {releases.map((release) => (
              <ReleaseCard key={release.version} release={release} current={release.version === appVersion} />
          ))}
        </ScrollView>
      </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 14,
  },
});
