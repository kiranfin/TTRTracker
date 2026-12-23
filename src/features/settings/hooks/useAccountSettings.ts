import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAuth } from '@/src/auth/AuthProvider';
import { resetSharingState } from '@/src/features/mytt/utils/sharing';
import { messageOf } from '@/src/utils/errorText';
import type { Translate } from './types';

type AuthAction = 'login' | 'register' | 'logout' | 'setEmail' | 'delete';

/**
 * Login, registration, e-mail and account deletion of the settings screen. `onSessionEnded` clears the
 * myTischtennis status and grants that belong to the account being left.
 */
export function useAccountSettings(t: Translate, onSessionEnded: () => void) {
  const { user, isAuthenticated, login, register, setEmail, logout, deleteAccount } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmailField] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<AuthAction | null>(null);

  const [emailInput, setEmailInput] = useState(user?.email ?? '');
  const [emailMessage, setEmailMessage] = useState<string | null>(null);

  useEffect(() => {
    setEmailInput(user?.email ?? '');
  }, [user?.email]);

  async function handleLogin() {
    setAuthLoading('login');
    setAuthMessage(null);

    try {
      const loggedInUser = await login({
        username: username.trim(),
        password,
      });

      setPassword('');
      setAuthMessage(t('settings.loggedInAs', { username: loggedInUser.username }));
    } catch (error) {
      setAuthMessage(messageOf(error, t, 'settings.loginFailed'));
    } finally {
      setAuthLoading(null);
    }
  }

  // Same rules as in the backend so a typo costs no request and is explained immediately.
  function validateRegistration(trimmedUsername: string, trimmedEmail: string) {
    if (trimmedUsername.length < 2 || trimmedUsername.length > 32) return t('errors.invalidUsernameLength');
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUsername)) return t('errors.invalidUsernameChars');
    if (password.length < 8) return t('errors.passwordTooShort');
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return t('errors.invalidEmail');

    return null;
  }

  async function handleRegister() {
    setAuthMessage(null);

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    const problem = validateRegistration(trimmedUsername, trimmedEmail);

    if (problem) {
      setAuthMessage(problem);
      return;
    }

    setAuthLoading('register');

    try {
      const registeredUser = await register({
        username: trimmedUsername,
        password,
        email: trimmedEmail || undefined,
      });

      setPassword('');
      setAuthMessage(t('settings.registeredAs', { username: registeredUser.username }));
    } catch (error) {
      setAuthMessage(messageOf(error, t, 'settings.registerFailed'));
    } finally {
      setAuthLoading(null);
    }
  }

  async function handleSaveEmail() {
    setAuthLoading('setEmail');
    setEmailMessage(null);

    try {
      const updatedUser = await setEmail(emailInput.trim());
      setEmailInput(updatedUser.email ?? '');
      setEmailMessage(t('settings.emailSaved'));
    } catch (error) {
      setEmailMessage(messageOf(error, t, 'settings.emailSaveError'));
    } finally {
      setAuthLoading(null);
    }
  }

  function openForgotPassword() {
    router.push('/request-password-reset');
  }

  function openEnterResetCode() {
    router.push('/reset-password');
  }

  async function handleLogout() {
    setAuthLoading('logout');
    setAuthMessage(null);
    onSessionEnded();

    try {
      await logout();
      setPassword('');
      setAuthMessage(t('settings.logoutSuccess'));
    } catch (error) {
      setAuthMessage(messageOf(error, t, 'settings.logoutFailed'));
    } finally {
      setAuthLoading(null);
    }
  }

  /** Deletes the account. The myTischtennis login on the device stays, it does not belong to the account. */
  async function handleDeleteAccount(deletePassword: string): Promise<boolean> {
    setAuthLoading('delete');
    setAuthMessage(null);

    try {
      await deleteAccount(deletePassword);
      onSessionEnded();
      setPassword('');
      await resetSharingState();

      return true;
    } catch (error) {
      setAuthMessage(messageOf(error, t, 'settings.deleteAccountFailed'));

      return false;
    } finally {
      setAuthLoading(null);
    }
  }

  return {
    user,
    isAuthenticated,
    username,
    setUsername,
    password,
    setPassword,
    email,
    setEmailField,
    emailInput,
    setEmailInput,
    emailMessage,
    authMessage,
    clearAuthMessage: () => setAuthMessage(null),
    authLoading,
    handleLogin,
    handleRegister,
    handleSaveEmail,
    openForgotPassword,
    openEnterResetCode,
    handleLogout,
    handleDeleteAccount,
    canSubmitAuth: username.trim().length >= 2 && password.length >= 8,
  };
}
