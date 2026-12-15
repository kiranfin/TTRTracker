import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { radius, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { useMyttConnect } from '../hooks/useMyttConnect';
import { CONSENT_BANNER_FIX_SCRIPT, MYTT_LOGIN_URL } from '../utils/login';
import { Spinner } from '@/src/components/Spinner';

type MyttConnectViewProps = {
  returnTo?: string;
};

/** Login page of myTischtennis in a WebView. The login is detected and saved without further input. */
export function MyttConnectView({ returnTo }: MyttConnectViewProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { status, message, attempt, onNavigationStateChange, saveNow, retry } = useMyttConnect(returnTo);

  const busy = status === 'preparing' || status === 'saving';

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenHeader title={t('mytt.title')} />

        <Banner tone="info" title={t('mytt.loginHint')} />

        <View style={[styles.webContainer, { borderColor: colors.line }]}>
          {status === 'login' || status === 'saving' ? (
            <WebView
              key={attempt}
              source={{ uri: MYTT_LOGIN_URL }}
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              javaScriptEnabled
              domStorageEnabled
              injectedJavaScriptBeforeContentLoaded={CONSENT_BANNER_FIX_SCRIPT}
              onNavigationStateChange={onNavigationStateChange}
              style={styles.webView}
            />
          ) : null}

          {busy ? (
            <View style={[styles.overlay, { backgroundColor: colors.canvas }]}>
              <Spinner size="large" />
              <Text style={[typeStyles.body, { color: colors.inkMuted }]}>
                {status === 'saving' ? t('mytt.saving') : t('mytt.loading')}
              </Text>
            </View>
          ) : null}

          {status === 'error' ? (
            <View style={[styles.overlay, { backgroundColor: colors.canvas }]}>
              <Text style={[typeStyles.body, styles.errorText, { color: colors.negative }]}>{message}</Text>
              <Button variant="primary" icon="refresh-outline" onPress={retry}>
                {t('mytt.retry')}
              </Button>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Button variant="primary" disabled={status !== 'login'} onPress={saveNow}>
            {t('mytt.finish')}
          </Button>
          <Button variant="ghost" icon="refresh-outline" disabled={busy} onPress={retry}>
            {t('mytt.reload')}
          </Button>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: space[4],
    paddingBottom: space[3],
    gap: space[3],
  },
  webContainer: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  webView: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
    padding: space[6],
  },
  errorText: {
    textAlign: 'center',
  },
  actions: {
    gap: space[1],
  },
});
