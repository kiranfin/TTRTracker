import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';
import { styles } from '../styles';
import { MessageText } from './MessageText';
import { TextField } from '@/src/components/TextField';

type SheetProps = {
  settings: SettingsController;
  visible: boolean;
  onClose: () => void;
};

export function AccountSheet({ settings, visible, onClose }: SheetProps) {
  const { colors } = useTheme();
  const {
    t,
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
    authLoading,
    canSubmitAuth,
    handleLogin,
    handleRegister,
    handleSaveEmail,
    openForgotPassword,
    openEnterResetCode,
    handleLogout,
    handleDeleteAccount,
  } = settings;

  // Second step of deleting: explanation and password, only then it starts.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    if (!visible) {
      setConfirmingDelete(false);
      setDeletePassword('');
    }
  }, [visible]);

  async function confirmDelete() {
    if (!deletePassword) return;

    const deleted = await handleDeleteAccount(deletePassword);

    if (deleted) {
      setConfirmingDelete(false);
      setDeletePassword('');
      onClose();
      appAlert(t('settings.accountDeleted'));
    }
  }

  // The reset screens sit above the tabs, so the sheet has to close first.
  function openResetScreen(open: () => void) {
    onClose();
    open();
  }

  return (
      <BottomSheet visible={visible} title={t('settings.account')} onClose={onClose}>
        <View style={styles.sheetBody}>
          {isAuthenticated && user ? (
              <>
                <Text style={[typeStyles.bodyStrong, { color: colors.ink }]}>
                  {t('settings.loggedInAs', { username: user.username })}
                </Text>
                {/* Freigaben laufen über den Benutzernamen, also muss man ihn weitergeben können. */}
                <Text style={[styles.backendText, { color: colors.inkMuted }]}>
                  {t('settings.accountUsernameHint', { username: user.username })}
                </Text>
              </>
          ) : (
              <Text style={[styles.backendText, { color: colors.inkMuted }]}>{t('settings.accountDescription')}</Text>
          )}

          {!isAuthenticated ? (
              <>
                <TextField
                    value={username}
                    onChangeText={setUsername}
                    placeholder={t('settings.usernamePlaceholder')}
                    accessibilityLabel={t('settings.usernamePlaceholder')}
                    autoCapitalize="none"
                />

                <TextField
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t('settings.passwordPlaceholder')}
                    accessibilityLabel={t('settings.passwordPlaceholder')}
                    secureTextEntry
                    autoCapitalize="none"
                />

                {/* Nur für die Registrierung, ohne E-Mail gibt es später keinen Passwort Reset. */}
                <TextField
                    value={email}
                    onChangeText={setEmailField}
                    placeholder={t('settings.emailPlaceholderOptional')}
                    accessibilityLabel={t('settings.emailPlaceholderOptional')}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />

                {!email.trim() ? (
                    <Text style={[styles.backendText, { color: colors.inkMuted }]}>{t('settings.registerEmailHint')}</Text>
                ) : null}

                <View style={styles.twoGrid}>
                  <Button
                      variant="primary"
                      icon="log-in-outline"
                      loading={authLoading === 'login'}
                      onPress={handleLogin}
                      style={styles.halfButton}
                  >
                    {t('settings.login')}
                  </Button>

                  <Button
                      variant="outline"
                      icon="person-add-outline"
                      loading={authLoading === 'register'}
                      onPress={handleRegister}
                      style={styles.halfButton}
                  >
                    {t('settings.register')}
                  </Button>
                </View>

                {!canSubmitAuth ? (
                    <Text style={[styles.backendText, { color: colors.inkMuted }]}>{t('settings.authHint')}</Text>
                ) : null}

                <View style={styles.twoGrid}>
                  <Button
                      variant="ghost"
                      icon="help-circle-outline"
                      onPress={() => openResetScreen(openForgotPassword)}
                      style={styles.halfButton}
                  >
                    {t('settings.forgotPassword')}
                  </Button>

                  <Button
                      variant="ghost"
                      icon="key-outline"
                      onPress={() => openResetScreen(openEnterResetCode)}
                      style={styles.halfButton}
                  >
                    {t('resetPassword.haveCode')}
                  </Button>
                </View>
              </>
          ) : (
              <>
                <Text style={[typeStyles.bodyStrong, { color: colors.ink }]}>{t('settings.email')}</Text>

                <Text style={[styles.backendText, { color: user?.email ? colors.inkMuted : colors.negative }]}>
                  {user?.email ? t('settings.emailDescription') : t('settings.emailMissingWarning')}
                </Text>

                <TextField
                    value={emailInput}
                    onChangeText={setEmailInput}
                    placeholder={t('settings.emailPlaceholder')}
                    accessibilityLabel={t('settings.emailPlaceholder')}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />

                <Button
                    variant="primary"
                    icon="save-outline"
                    loading={authLoading === 'setEmail'}
                    onPress={handleSaveEmail}
                >
                  {t('settings.saveEmail')}
                </Button>

                <MessageText
                    message={emailMessage}
                    tone={emailMessage === t('settings.emailSaved') ? 'positive' : 'negative'}
                />

                <Button variant="outline" icon="log-out-outline" loading={authLoading === 'logout'} onPress={handleLogout}>
                  {t('settings.logout')}
                </Button>

                {confirmingDelete ? (
                    <>
                      <Text style={[typeStyles.bodyStrong, { color: colors.negative }]}>
                        {t('settings.deleteAccountTitle')}
                      </Text>

                      <Text style={[styles.backendText, { color: colors.inkMuted }]}>{t('settings.deleteAccountBody')}</Text>

                      <TextField
                          value={deletePassword}
                          onChangeText={setDeletePassword}
                          placeholder={t('settings.deleteAccountPassword')}
                          accessibilityLabel={t('settings.deleteAccountPassword')}
                          secureTextEntry
                          autoCapitalize="none"
                      />

                      <Button
                          variant="destructive"
                          icon="trash-outline"
                          disabled={!deletePassword}
                          loading={authLoading === 'delete'}
                          onPress={() => {
                            confirmDelete().catch(() => undefined);
                          }}
                      >
                        {t('settings.deleteAccountConfirm')}
                      </Button>

                      <Button
                          variant="ghost"
                          onPress={() => {
                            setConfirmingDelete(false);
                            setDeletePassword('');
                          }}
                      >
                        {t('settings.cancel')}
                      </Button>
                    </>
                ) : (
                    <ListGroup>
                      <ListRow
                          leading={<Ionicons name="trash-outline" size={18} color={colors.negative} />}
                          title={t('settings.deleteAccount')}
                          destructive
                          onPress={() => setConfirmingDelete(true)}
                      />
                    </ListGroup>
                )}
              </>
          )}

          <MessageText message={authMessage} />
        </View>
      </BottomSheet>
  );
}
