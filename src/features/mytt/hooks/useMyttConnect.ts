import CookieManager from '@preeternal/react-native-cookie-manager';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { WebViewNavigation } from 'react-native-webview';

import { ApiError } from '@/src/api/client';
import { saveLocalMyttSession } from '@/src/api/myttData';
import { myttDirect } from '@/src/api/myttDirect';
import { useI18n } from '@/src/i18n/I18nProvider';
import { getMePlayerNuid } from '@/src/storage/mePlayer';
import { notifyMyttConnected } from '../utils/connectionEvents';
import { cleanupServerSession } from '../utils/sharing';
import { MYTT_BASE_URL, cookiesToHeader, getMyttPath, hasUnauthenticatedStatus, isAuthPath } from '../utils/login';
import { messageOf } from '@/src/utils/errorText';

export type MyttConnectStatus = 'preparing' | 'login' | 'saving' | 'error';

export function useMyttConnect(returnTo?: string) {
  const { t } = useI18n();

  const [status, setStatus] = useState<MyttConnectStatus>('preparing');
  const [message, setMessage] = useState<string | null>(null);
  // Neuer Wert startet die WebView frisch (Retry).
  const [attempt, setAttempt] = useState(0);

  const handled = useRef(false);
  const sawLoginPage = useRef(false);
  const useWebKit = useMemo(() => Platform.OS === 'ios', []);

  // Every connect starts with a fresh login, otherwise an expired session from the WebView cookie store would
  // pass as a success.
  useEffect(() => {
    let active = true;

    handled.current = false;
    sawLoginPage.current = false;
    setMessage(null);
    setStatus('preparing');

    CookieManager.clearAll(useWebKit)
        .catch(() => undefined)
        .then(() => {
          if (active) setStatus('login');
        });

    return () => {
      active = false;
    };
  }, [attempt, useWebKit]);

  function finish() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace((returnTo || '/') as Parameters<typeof router.replace>[0]);
  }

  // Checks the cookie with a real call for the me-profile so a cookie without a login is not stored as a
  // connection. Without a me-profile there is nothing to check, then the cookie counts.
  async function assertLoggedIn(cookieHeader: string) {
    const meNuid = await getMePlayerNuid();

    if (!meNuid) return;

    try {
      const response = await myttDirect.getPlayerTtr(cookieHeader, meNuid);

      if (response.data.error) throw new ApiError('not logged in', 401, 'MYTT_AUTH_EXPIRED');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'MYTT_AUTH_EXPIRED') {
        throw new Error(t('mytt.notLoggedIn'));
      }

      // Other errors (network, outage at myTischtennis) say nothing about the login.
    }
  }

  async function completeLogin() {
    handled.current = true;
    setStatus('saving');

    try {
      const cookies = await CookieManager.get(MYTT_BASE_URL, useWebKit);
      const cookieHeader = cookiesToHeader(cookies as Parameters<typeof cookiesToHeader>[0]);

      if (cookieHeader.length < 5) {
        throw new Error(t('mytt.noCookies'));
      }

      await assertLoggedIn(cookieHeader);

      // The cookie stays on the device. The server gets at most the fetched state, with a grant.
      await saveLocalMyttSession(cookieHeader);
      cleanupServerSession().catch(() => undefined);

      notifyMyttConnected();
      finish();
    } catch (error) {
      setMessage(messageOf(error, t, 'mytt.saveError'));
      setStatus('error');
    }
  }

  // Login detected: login page seen and afterwards moved to a page outside the login pages.
  function onNavigationStateChange(state: WebViewNavigation) {
    if (handled.current || state.loading) return;

    const path = getMyttPath(state.url);

    if (path === null) return;

    if (isAuthPath(path) || hasUnauthenticatedStatus(state.url)) {
      sawLoginPage.current = true;
      return;
    }

    if (sawLoginPage.current) {
      completeLogin().catch(() => undefined);
    }
  }

  // Safety net in case the automatic detection did not notice the login.
  function saveNow() {
    if (handled.current) return;

    completeLogin().catch(() => undefined);
  }

  function retry() {
    setAttempt((current) => current + 1);
  }

  return { status, message, attempt, onNavigationStateChange, saveNow, retry };
}
