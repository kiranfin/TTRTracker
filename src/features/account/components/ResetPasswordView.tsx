import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { TextField } from '@/src/components/TextField';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useResetPassword } from '../hooks/useResetPassword';
import { AccountFormLayout } from './AccountFormLayout';

type ResetPasswordViewProps = {
  // Token from the deep link in the email, prefilled when the app was opened through it.
  token?: string;
};

/** Sets a new password with the token or link from the email. */
export function ResetPasswordView({ token }: ResetPasswordViewProps) {
  const { t } = useI18n();
  const form = useResetPassword(token);

  if (form.success) {
    return (
      <AccountFormLayout title={t('resetPassword.newPasswordTitle')}>
        <View style={styles.group}>
          <Banner tone="success" title={t('resetPassword.success')} />
          <Button variant="primary" icon="log-in-outline" onPress={() => router.replace('/(tabs)/settings')}>
            {t('resetPassword.backToLogin')}
          </Button>
        </View>
      </AccountFormLayout>
    );
  }

  return (
    <AccountFormLayout title={t('resetPassword.newPasswordTitle')} description={t('resetPassword.newPasswordDescription')}>
      <TextField
        label={t('resetPassword.tokenLabel')}
        placeholder={t('resetPassword.tokenPlaceholder')}
        value={form.tokenInput}
        onChangeText={form.setTokenInput}
        autoCapitalize="none"
        autoCorrect={false}
        error={form.fieldErrors.token}
      />
      <TextField
        label={t('resetPassword.newPasswordLabel')}
        value={form.password}
        onChangeText={form.setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        error={form.fieldErrors.password}
      />
      <TextField
        label={t('resetPassword.confirmLabel')}
        value={form.confirmPassword}
        onChangeText={form.setConfirmPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        error={form.fieldErrors.confirm}
        onSubmitEditing={form.submit}
        returnKeyType="done"
      />

      {form.requestError ? <Banner tone="error" title={form.requestError} /> : null}

      <View style={styles.group}>
        <Button variant="primary" loading={form.loading} onPress={form.submit}>
          {t('resetPassword.submitCta')}
        </Button>
        {form.invalidToken ? (
          <Button variant="secondary" icon="refresh-outline" onPress={() => router.replace('/request-password-reset')}>
            {t('resetPassword.requestCta')}
          </Button>
        ) : null}
      </View>
    </AccountFormLayout>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: space[2],
  },
});
