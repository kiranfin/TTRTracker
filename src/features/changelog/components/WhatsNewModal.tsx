import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useWhatsNew } from '../useWhatsNew';
import { getAppVersion } from '../utils';
import { ChangeGroups } from './ChangeGroups';

// More than this already reads like a text. The rest is under "All changes".
const MAX_ITEMS = 4;

/**
 * A short note after an update, shown exactly once. Lists only the new features, everything else is in the
 * changelog. Closing, back or a tap outside counts as seen.
 */
export function WhatsNewModal() {
  const { t } = useI18n();
  const { releases, visible, dismiss } = useWhatsNew();

  const allItems = releases.flatMap((release) => release.items);
  const newItems = allItems.filter((item) => item.type === 'new');
  // An update without new features lists the improvements and fixes instead.
  const shown = (newItems.length > 0 ? newItems : allItems).slice(0, MAX_ITEMS);
  const version = releases[0]?.version ?? getAppVersion();

  function openChangelog() {
    dismiss();
    router.push('/changelog' as Href);
  }

  return (
    <BottomSheet visible={visible} title={t('changelog.whatsNewTitle', { version })} onClose={dismiss}>
      <View style={styles.body}>
        <ChangeGroups items={shown} />

        <View style={styles.actions}>
          <Button variant="primary" onPress={dismiss}>
            {t('changelog.whatsNewContinue')}
          </Button>
          <Button variant="ghost" onPress={openChangelog}>
            {t('changelog.whatsNewAll')}
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space[5],
    paddingBottom: space[2],
  },
  actions: {
    gap: space[2],
  },
});
