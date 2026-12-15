import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import type { MyttExpiredShowing } from '../types';

type MyttExpiredCardProps = {
  // What the TTR card below shows right now, so the text matches it exactly.
  showing: MyttExpiredShowing;
};

/**
 * Warning above the TTR card when the myTischtennis login on this device has expired. The button goes straight
 * to the login, afterwards the home screen reloads on its own (useOnMyttConnected).
 */
export function MyttExpiredCard({ showing }: MyttExpiredCardProps) {
  const { t } = useI18n();

  const body =
      showing === 'public'
          ? t('home.myttExpiredPublic')
          : showing === 'lastKnown'
              ? t('home.myttExpiredLastKnown')
              : t('home.myttExpiredNothing');

  return (
      <View style={styles.wrap}>
        <Banner tone="warning" title={t('home.myttExpiredTitle')} message={body} />

        <Button variant="primary" icon="log-in-outline" onPress={() => router.push('/mytt-connect')}>
          {t('mytt.renewAction')}
        </Button>
      </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[3],
  },
});
