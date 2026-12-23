import { useEffect, useState } from 'react';

import { ensureApiTargetLoaded, getApiTarget, setApiTarget, type ApiTarget } from '@/src/api/apiTarget';
import { clearApiCache, getApiBaseUrl, invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { devOr, messageOf } from '@/src/utils/errorText';
import type { Translate } from './types';

/**
 * Backend target, health check and cache of the settings screen. `onBeforeTargetChange` clears the state
 * of other sections that belongs to the backend being left (account message, myTischtennis status, grants).
 */
export function useServerSettings(t: Translate, onBeforeTargetChange: () => void) {
  const [health, setHealth] = useState<string | null>(null);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [apiTarget, setApiTargetState] = useState<ApiTarget>(() => getApiTarget());
  const [apiBaseUrl, setApiBaseUrl] = useState(() => getApiBaseUrl());

  useEffect(() => {
    let active = true;

    ensureApiTargetLoaded()
      .then((target) => {
        if (!active) return;

        setApiTargetState(target);
        setApiBaseUrl(getApiBaseUrl());
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  async function checkHealth() {
    setChecking(true);
    setHealth(null);
    setHealthOk(null);

    try {
      const response = await ttApi.health();
      setHealth(response.ok ? t('settings.backendReachable') : devOr(t, 'settings.backendOkFalse', 'settings.backendUnreachable'));
      setHealthOk(Boolean(response.ok));
    } catch (error) {
      setHealth(messageOf(error, t, 'settings.backendUnreachable'));
      setHealthOk(false);
    } finally {
      setChecking(false);
    }
  }

  // Check the server status for the "Server" row once per backend
  useEffect(() => {
    if (!apiBaseUrl) return;
    checkHealth().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  async function handleClearCache() {
    setCacheMessage(null);

    await clearApiCache();

    setCacheMessage(t('settings.cacheCleared'));
  }

  async function handleChangeApiTarget(target: ApiTarget) {
    // Status and grants belong to the respective backend
    setHealth(null);
    setHealthOk(null);
    onBeforeTargetChange();

    await setApiTarget(target);

    // The cache keys contain the base URL, still everything should be reloaded after the switch.
    await invalidateApiCache();

    setApiTargetState(getApiTarget());
    setApiBaseUrl(getApiBaseUrl());
  }

  return {
    health,
    healthOk,
    checking,
    apiTarget,
    apiBaseUrl,
    checkHealth,
    cacheMessage,
    handleClearCache,
    handleChangeApiTarget,
  };
}
