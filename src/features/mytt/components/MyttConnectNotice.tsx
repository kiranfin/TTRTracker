import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { MyttConnectPrompt, type MyttConnectReason } from './MyttConnectPrompt';

type MyttConnectNoticeProps = {
  message: string;
  reason?: MyttConnectReason;
  returnTo?: string;
};

/** Notice instead of an error when a value needs a myTischtennis connection. */
export function MyttConnectNotice({ message, reason = 'missing', returnTo }: MyttConnectNoticeProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [promptOpen, setPromptOpen] = useState(false);

  return (
      <>
        <Card style={styles.card}>
          <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{message}</Text>

          <Button variant="outline" icon="link-outline" onPress={() => setPromptOpen(true)}>
            {reason === 'expired' ? t('mytt.renewTitle') : t('mytt.noticeConnect')}
          </Button>
        </Card>

        <MyttConnectPrompt visible={promptOpen} onClose={() => setPromptOpen(false)} reason={reason} returnTo={returnTo} />
      </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space[4],
    gap: space[3],
  },
});
