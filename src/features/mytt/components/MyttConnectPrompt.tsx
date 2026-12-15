import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';

export type MyttConnectReason = 'missing' | 'expired';

type MyttConnectPromptProps = {
  visible: boolean;
  onClose: () => void;
  reason?: MyttConnectReason;
  // Target route for the case that there is no "back" after the login.
  returnTo?: string;
};

/** Explains briefly what myTischtennis is needed for and opens the login flow. */
export function MyttConnectPrompt({ visible, onClose, reason = 'missing', returnTo }: MyttConnectPromptProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const expired = reason === 'expired';

  function openConnect() {
    onClose();
    router.push({ pathname: '/mytt-connect', params: returnTo ? { returnTo } : {} });
  }

  return (
      <BottomSheet
          visible={visible}
          title={expired ? t('mytt.renewTitle') : t('mytt.promptTitle')}
          onClose={onClose}
      >
        <View style={styles.body}>
          <Text style={[typeStyles.body, { color: colors.inkMuted }]}>
            {expired ? t('mytt.renewBody') : t('mytt.promptBody')}
          </Text>

          <View style={styles.actions}>
            <Button variant="primary" icon="log-in-outline" onPress={openConnect}>
              {expired ? t('mytt.renewAction') : t('mytt.promptConnect')}
            </Button>

            <Button variant="ghost" onPress={onClose}>
              {t('mytt.promptLater')}
            </Button>
          </View>
        </View>
      </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space[4],
  },
  actions: {
    gap: space[2],
  },
});
