import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { TextField } from '@/src/components/TextField';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useRequestPasswordReset } from '../hooks/useRequestPasswordReset';
import { AccountFormLayout } from './AccountFormLayout';

/** Asks for the account email and requests the reset link. Afterwards it points on to the code entry. */
export function RequestPasswordResetView() {
  const { t } = useI18n();
  const form = useRequestPasswordReset();

  return (
    <AccountFormLayout title={t('resetPassword.requestTitle')} description={form.sent ? undefined : t('resetPassword.requestDescription')}>
      {form.sent ? (
        <View style={styles.group}>
          <Banner tone="success" title={t('resetPassword.requestSent')} />
          <Button variant="primary" icon="key-outline" onPress={() => router.push('/reset-password')}>
            {t('resetPassword.haveCode')}
          </Button>
          <Button variant="ghost" onPress={() => router.back()}>
            {t('common.back')}
          </Button>
        </View>
      ) : (
        <>
          <TextField
            label={t('resetPassword.emailLabel')}
            value={form.email}
            onChangeText={form.setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            error={form.emailError ?? undefined}
            onSubmitEditing={form.submit}
            returnKeyType="send"
          />

          {form.requestError ? <Banner tone="error" title={form.requestError} /> : null}

          <View style={styles.group}>
            <Button variant="primary" loading={form.loading} onPress={form.submit}>
              {t('resetPassword.requestCta')}
            </Button>
            <Button variant="ghost" onPress={() => router.push('/reset-password')}>
              {t('resetPassword.haveCode')}
            </Button>
          </View>
        </>
      )}
    </AccountFormLayout>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: space[2],
  },
});
