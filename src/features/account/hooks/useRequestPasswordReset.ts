import { useState } from 'react';

import { requestPasswordReset } from '@/src/api/auth';
import { useI18n } from '@/src/i18n/I18nProvider';
import { messageOf } from '@/src/utils/errorText';

/** State and submit of the "request a reset link" form. */
export function useRequestPasswordReset() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  async function submit() {
    setEmailError(null);
    setRequestError(null);

    if (!email.trim()) {
      setEmailError(t('errors.invalidEmail'));
      return;
    }

    setLoading(true);

    try {
      await requestPasswordReset({ email: email.trim() });
      // The backend answers the same whether or not an account exists for the address, so success only means the
      // request arrived. Errors (no network, server problem, mail off, asked too often) never concern a single
      // address and are therefore shown.
      setSent(true);
    } catch (error) {
      setRequestError(messageOf(error, t, 'resetPassword.requestFailed'));
    } finally {
      setLoading(false);
    }
  }

  return { email, setEmail, loading, sent, emailError, requestError, submit };
}
