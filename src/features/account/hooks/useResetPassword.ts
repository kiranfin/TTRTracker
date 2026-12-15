import { useState } from 'react';

import { resetPassword } from '@/src/api/auth';
import { ApiError } from '@/src/api/client';
import { useI18n } from '@/src/i18n/I18nProvider';
import { messageOf } from '@/src/utils/errorText';
import { extractToken, MIN_PASSWORD_LENGTH } from '../utils';

type FieldErrors = { token?: string; password?: string; confirm?: string };

/** State, validation and submit of the "set a new password" form. */
export function useResetPassword(initialToken?: string) {
  const { t } = useI18n();
  const [tokenInput, setTokenInput] = useState(initialToken ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [invalidToken, setInvalidToken] = useState(false);
  const [success, setSuccess] = useState(false);

  function validate(token: string): FieldErrors {
    if (!token) return { token: t('resetPassword.tokenMissing') };
    if (password.length < MIN_PASSWORD_LENGTH) return { password: t('settings.authHint') };
    if (password !== confirmPassword) return { confirm: t('resetPassword.passwordsDontMatch') };

    return {};
  }

  async function submit() {
    const token = extractToken(tokenInput);
    const errors = validate(token);

    setRequestError(null);
    setInvalidToken(false);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) return;

    setLoading(true);

    try {
      await resetPassword({ token, password });
      setSuccess(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN') {
        setInvalidToken(true);
        setRequestError(t('resetPassword.invalidToken'));
      } else {
        setRequestError(messageOf(error, t, 'resetPassword.genericError'));
      }
    } finally {
      setLoading(false);
    }
  }

  return {
    tokenInput,
    setTokenInput,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    loading,
    fieldErrors,
    requestError,
    invalidToken,
    success,
    submit,
  };
}
