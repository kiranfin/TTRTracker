import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';
import { styles } from '../styles';
import { MessageText } from './MessageText';
import { SettingsInput } from './SettingsInput';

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

  // Zweiter Schritt zum Löschen: Erklärung und Passwort, erst dann geht es los.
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

  // Die Reset Screens liegen über den Tabs, das Sheet muss vorher zu.
  function openResetScreen(open: () => void) {
    onClose();
    open();
  }

  return (
      <BottomSheet visible={visible} title={t('settings.account')} onClose={onClose}>
        <View style={styles.sheetBody}>
          {isAuthenticated && user ? (
              <>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>
                  {t('settings.loggedInAs', { username: user.username })}
                </Text>
                {/* Freigaben laufen über den Benutzernamen, also muss man ihn weitergeben können. */}
                <Text style={[styles.backendText, { color: colors.mutedText }]}>
                  {t('settings.accountUsernameHint', { username: user.username })}
                </Text>
              </>
          ) : (
              <Text style={[styles.backendText, { color: colors.mutedText }]}>{t('settings.accountDescription')}</Text>
          )}

          {!isAuthenticated ? (
              <>
                <SettingsInput
                    value={username}
                    onChangeText={setUsername}
                    placeholder={t('settings.usernamePlaceholder')}
                    autoCapitalize="none"
                />

                <SettingsInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t('settings.passwordPlaceholder')}
                    secureTextEntry
                    autoCapitalize="none"
                />

                {/* Nur für die Registrierung, ohne E-Mail gibt es später keinen Passwort Reset. */}
                <SettingsInput
                    value={email}
                    onChangeText={setEmailField}
                    placeholder={t('settings.emailPlaceholderOptional')}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />

                {!email.trim() ? (
                    <Text style={[styles.backendText, { color: colors.mutedText }]}>{t('settings.registerEmailHint')}</Text>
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
                    <Text style={[styles.backendText, { color: colors.mutedText }]}>{t('settings.authHint')}</Text>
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
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('settings.email')}</Text>

                <Text style={[styles.backendText, { color: user?.email ? colors.mutedText : colors.negative }]}>
                  {user?.email ? t('settings.emailDescription') : t('settings.emailMissingWarning')}
                </Text>

                <SettingsInput
                    value={emailInput}
                    onChangeText={setEmailInput}
                    placeholder={t('settings.emailPlaceholder')}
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
                      <Text style={[typography.bodyStrong, { color: colors.destructive }]}>
                        {t('settings.deleteAccountTitle')}
                      </Text>

                      <Text style={[styles.backendText, { color: colors.mutedText }]}>{t('settings.deleteAccountBody')}</Text>

                      <SettingsInput
                          value={deletePassword}
                          onChangeText={setDeletePassword}
                          placeholder={t('settings.deleteAccountPassword')}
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
                          leading={<Ionicons name="trash-outline" size={18} color={colors.destructive} />}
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
