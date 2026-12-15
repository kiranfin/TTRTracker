import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ensureApiTargetLoaded, getApiTarget, setApiTarget, type ApiTarget } from '@/src/api/apiTarget';
import { clearApiCache, getApiBaseUrl, invalidateApiCache } from '@/src/api/client';
import { createMyttGrant, getMyttGrants, getMyttStatus, revokeMyttGrant } from '@/src/api/mytt';
import { hasLocalMyttSession } from '@/src/api/myttData';
import { ttApi } from '@/src/api/tttracker';
import { useAuth } from '@/src/auth/AuthProvider';
import {
  confirmSnapshotSharing,
  forgetSharingStatus,
  hasSnapshotConsent,
  resetSharingState,
  uploadOwnSnapshot,
} from '@/src/features/mytt/utils/sharing';
import { getLocalMyttCookie } from '@/src/storage/myttSession';
import { useI18n } from '@/src/i18n/I18nProvider';
import { getEventsWidgetEnabled, setEventsWidgetEnabled } from '@/src/storage/eventsWidget';
import { isWidgetPlaced } from '@/src/features/widget/snapshot';
import { refreshWidgets } from '@/src/features/widget/refresh';
import { getRankBadgesEnabled, setRankBadgesEnabled } from '@/src/storage/rankBadges';
import { getTtrGoal, parseTtrGoal, setTtrGoal } from '@/src/storage/ttrGoal';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';
import { clearMeClub, getMeClub, setMeClub as saveMeClub } from '@/src/storage/meClub';
import type { MeClub } from '@/src/storage/meClub';
import type { NormalizedClub } from '@/src/types/tttracker';
import {
  clearMePlayerNuid,
  getMeBirthYear,
  getMePlayerName,
  getMePlayerNuid,
  setMeBirthYear,
  setMePlayerName,
  setMePlayerNuid,
} from '@/src/storage/mePlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { applyNotificationSettings } from '@/src/features/notifications/apply';
import { requestNotificationPermission, showPermissionDeniedAlert } from '@/src/features/notifications/permissions';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  REMINDER_LEADS,
  updateNotificationSettings,
  updateNotificationState,
  type NotificationSettings,
  type ReminderLead,
} from '@/src/storage/notifications';
import type { MyttGrant, MyttStatusView } from '../types';
import { DEFAULT_ACCENT, normalizeAccent } from '@/src/theme/accents';
import { formatClubId, getClubDisplayName, normalizeGrants, normalizeMyttStatus, parseClubIdInput } from '../utils';
import { devOr, messageOf } from '@/src/utils/errorText';

// When switching on, the baseline starts anew, otherwise a message would come for everything that happened
// since switching off.
const NOTIFICATION_BASELINE_RESET = {
  ttr: { lastTtr: undefined, lastTtrCheckDay: undefined },
  qttr: { lastQttr: undefined, lastQttrPeriod: undefined, lastQttrCheckDay: undefined },
  matchMoved: { knownMeetings: null },
  matchResult: { resultBaseline: null, notifiedResults: [] as string[] },
  matchReminder: {},
} as const;

function getLocalStatusView(t: ReturnType<typeof useI18n>['t']): MyttStatusView {
  return {
    hasSession: true,
    expired: false,
    label: t('settings.statusConnected'),
    detail: t('settings.statusLocalDetail'),
  };
}

export function useSettings() {
  const {
    colors,
    mode,
    accent,
    setMode,
    setAccent,
    backgroundImageUri,
    setBackgroundImageUri,
    clearBackgroundImageUri,
  } = useTheme();

  const { language, setLanguage, t } = useI18n();
  const { user, isAuthenticated, login, register, setEmail, logout, deleteAccount } = useAuth();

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

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmailField] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<
      'login' | 'register' | 'logout' | 'setEmail' | 'delete' | null
  >(null);

  const [emailInput, setEmailInput] = useState(user?.email ?? '');
  const [emailMessage, setEmailMessage] = useState<string | null>(null);

  useEffect(() => {
    setEmailInput(user?.email ?? '');
  }, [user?.email]);

  const [myttStatus, setMyttStatus] = useState<MyttStatusView | null>(null);
  const [myttMessage, setMyttMessage] = useState<string | null>(null);
  const [myttLoading, setMyttLoading] = useState<'status' | null>(null);

  const [grants, setGrants] = useState<MyttGrant[]>([]);
  const [grantUsername, setGrantUsername] = useState('');
  const [grantMessage, setGrantMessage] = useState<string | null>(null);
  const [grantLoading, setGrantLoading] = useState<'load' | 'create' | null>(null);
  const [deletingGrantId, setDeletingGrantId] = useState<string | null>(null);

  const [savedMeNuid, setSavedMeNuid] = useState<string | null>(null);
  const [savedMeName, setSavedMeName] = useState<string | null>(null);

  const [clubIdInput, setClubIdInput] = useState('');
  const [clubNameInput, setClubNameInput] = useState('');
  const [savedMeClub, setSavedMeClub] = useState<MeClub | null>(null);
  const [meClubMessage, setMeClubMessage] = useState<string | null>(null);
  const [meClubLoading, setMeClubLoading] = useState<'save' | 'clear' | null>(null);

  const [backgroundMessage, setBackgroundMessage] = useState<string | null>(null);
  const [backgroundLoading, setBackgroundLoading] = useState<'pick' | 'clear' | null>(null);

  const [eventsWidgetEnabled, setEventsWidgetEnabledState] = useState(false);
  // Ranking badges on player profiles: on by default.
  const [rankBadgesEnabled, setRankBadgesEnabledState] = useState(true);
  // TTR goal for the widget, null without a goal
  const [ttrGoal, setTtrGoalState] = useState<number | null>(null);
  const [birthYear, setBirthYearState] = useState<number | null>(null);

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  // The choice of teams is only applied when the sheet closes, not after every tap.
  const teamsDirty = useRef(false);
  // Teams saved as favorites. They can be chosen in addition to the club teams.
  const [favoriteTeams, setFavoriteTeams] = useState<FavoriteItem[]>([]);

  const [draftAccent, setDraftAccent] = useState(() => normalizeAccent(accent));

  const savedAccent = useMemo(() => normalizeAccent(accent), [accent]);

  useEffect(() => {
    setDraftAccent((current) => {
      if (current === savedAccent) return current;
      return savedAccent;
    });
  }, [savedAccent]);

  function handlePreviewAccent(hex: string) {
    const normalized = normalizeAccent(hex);

    setDraftAccent((current) => {
      if (current === normalized) return current;
      return normalized;
    });
  }

  function handleApplyAccent() {
    const normalized = normalizeAccent(draftAccent);

    setDraftAccent((current) => {
      if (current === normalized) return current;
      return normalized;
    });

    setAccent(normalized).catch(() => undefined);
  }

  function handleResetAccentPreview() {
    handlePreviewAccent(DEFAULT_ACCENT);
  }

  async function handlePickBackgroundImage() {
    setBackgroundLoading('pick');
    setBackgroundMessage(null);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        throw new Error(
            t('settings.backgroundPermissionError'),
        );
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.88,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        setBackgroundMessage(t('settings.backgroundNoChange'));
        return;
      }

      await setBackgroundImageUri(result.assets[0].uri);
      setBackgroundMessage(t('settings.backgroundSaved'));
    } catch (error) {
      setBackgroundMessage(
          messageOf(error, t, 'settings.backgroundSaveError'),
      );
    } finally {
      setBackgroundLoading(null);
    }
  }

  async function handleClearBackgroundImage() {
    setBackgroundLoading('clear');
    setBackgroundMessage(null);

    try {
      await clearBackgroundImageUri();
      setBackgroundMessage(t('settings.backgroundRestored'));
    } catch (error) {
      setBackgroundMessage(
          messageOf(error, t, 'settings.backgroundRemoveError'),
      );
    } finally {
      setBackgroundLoading(null);
    }
  }

  useFocusEffect(
      useCallback(() => {
        let active = true;

        async function loadLocalProfileSettings() {
          try {
            const [storedNuid, storedClub, storedName, storedEventsWidget, storedRankBadges, storedNotifications, storedGoal, storedFavorites, storedBirthYear] =
                await Promise.all([
                  getMePlayerNuid(),
                  getMeClub(),
                  getMePlayerName(),
                  getEventsWidgetEnabled(),
                  getRankBadgesEnabled(),
                  getNotificationSettings(),
                  getTtrGoal(),
                  getFavorites(),
                  getMeBirthYear(),
                ]);

            if (!active) return;

            setSavedMeNuid(storedNuid);
            setSavedMeName(storedNuid ? storedName : null);

            setSavedMeClub(storedClub);
            setClubIdInput(formatClubId(storedClub));
            setClubNameInput(getClubDisplayName(storedClub));

            setFavoriteTeams(storedFavorites.filter((item) => item.type === 'team'));
            setEventsWidgetEnabledState(storedEventsWidget);
            setRankBadgesEnabledState(storedRankBadges);
            setNotificationSettings(storedNotifications);
            setTtrGoalState(storedGoal);
            setBirthYearState(storedBirthYear);
          } catch {
            if (!active) return;

            setSavedMeNuid(null);
            setSavedMeClub(null);
          }
        }

        loadLocalProfileSettings().catch(() => undefined);

        return () => {
          active = false;
        };
      }, []),
  );

  async function handleToggleEventsWidget(next: boolean) {
    setEventsWidgetEnabledState(next);

    try {
      await setEventsWidgetEnabled(next);
    } catch {
      setEventsWidgetEnabledState(!next);
    }
  }

  // Stores the TTR goal (null deletes it) and redraws the widgets. Returns false if it did not work.
  async function saveTtrGoal(goal: number | null) {
    const previous = ttrGoal;

    setTtrGoalState(goal);

    try {
      await setTtrGoal(goal);

      // The widget reads the goal itself when drawing, it only needs the nudge
      if (await isWidgetPlaced()) await refreshWidgets();

      return true;
    } catch {
      setTtrGoalState(previous);

      return false;
    }
  }

  /** From the text field: false on invalid input or an error. */
  async function handleSaveTtrGoal(input: string) {
    const goal = parseTtrGoal(input);

    return goal === null ? false : saveTtrGoal(goal);
  }

  function handleClearTtrGoal() {
    return saveTtrGoal(null);
  }

  // Birth year for the change factor in the TTR calculator (null deletes it). Returns false if it did not
  // work.
  async function handleSaveBirthYear(year: number | null) {
    try {
      await setMeBirthYear(year);
      setBirthYearState(year);

      return true;
    } catch {
      return false;
    }
  }

  async function handleToggleRankBadges(next: boolean) {
    setRankBadgesEnabledState(next);

    try {
      await setRankBadgesEnabled(next);
    } catch {
      setRankBadgesEnabledState(!next);
    }
  }

  // Returns true if the switch was changed. Without permission it stays off and a hint appears.
  async function handleToggleNotification(key: 'ttr' | 'matchReminder' | 'qttr' | 'matchMoved' | 'matchResult', next: boolean) {
    const previous = notificationSettings;

    if (next && (await requestNotificationPermission()) !== 'granted') {
      showPermissionDeniedAlert(t);
      return false;
    }

    setNotificationSettings({ ...previous, [key]: next });

    try {
      const saved = await updateNotificationSettings({ [key]: next });

      if (next) await updateNotificationState({ ...NOTIFICATION_BASELINE_RESET[key] });

      setNotificationSettings(saved);
      applyNotificationSettings(saved).catch(() => undefined);

      return true;
    } catch {
      setNotificationSettings(previous);
      return false;
    }
  }

  async function handleToggleNotificationTeam(teamId: string) {
    const previous = notificationSettings;
    const teamIds = previous.teamIds.includes(teamId)
        ? previous.teamIds.filter((id) => id !== teamId)
        : [...previous.teamIds, teamId];

    setNotificationSettings({ ...previous, teamIds });

    try {
      setNotificationSettings(await updateNotificationSettings({ teamIds }));
      // For newly chosen teams the reschedule baseline starts anew.
      await updateNotificationState({ knownMeetings: null, resultBaseline: null });
      teamsDirty.current = true;
    } catch {
      setNotificationSettings(previous);
    }
  }

  // Like handleToggleNotificationTeam, only for favorite teams (teamId of the favorite).
  async function handleToggleNotificationFavoriteTeam(teamId: string) {
    const previous = notificationSettings;
    const favoriteTeamIds = previous.favoriteTeamIds.includes(teamId)
        ? previous.favoriteTeamIds.filter((id) => id !== teamId)
        : [...previous.favoriteTeamIds, teamId];

    setNotificationSettings({ ...previous, favoriteTeamIds });

    try {
      setNotificationSettings(await updateNotificationSettings({ favoriteTeamIds }));
      await updateNotificationState({ knownMeetings: null, resultBaseline: null });
      teamsDirty.current = true;
    } catch {
      setNotificationSettings(previous);
    }
  }

  function handleCloseNotificationTeams() {
    if (!teamsDirty.current) return;

    teamsDirty.current = false;
    applyNotificationSettings().catch(() => undefined);
  }

  // Select or deselect a time. The last one stays, without a time there would be no reminder.
  async function handleToggleReminderLead(lead: ReminderLead) {
    const previous = notificationSettings;
    const selected = previous.reminderLeads.includes(lead);

    if (selected && previous.reminderLeads.length === 1) return;

    const toggled = selected ? previous.reminderLeads.filter((item) => item !== lead) : [...previous.reminderLeads, lead];
    const reminderLeads = REMINDER_LEADS.filter((item) => toggled.includes(item));

    setNotificationSettings({ ...previous, reminderLeads });

    try {
      const saved = await updateNotificationSettings({ reminderLeads });

      setNotificationSettings(saved);
      applyNotificationSettings(saved).catch(() => undefined);
    } catch {
      setNotificationSettings(previous);
    }
  }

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

  async function handleClearCache() {
    setCacheMessage(null);

    await clearApiCache();

    setCacheMessage(t('settings.cacheCleared'));
  }

  async function handleChangeApiTarget(target: ApiTarget) {
    // Status and grants belong to the respective backend
    setHealth(null);
    setHealthOk(null);
    setAuthMessage(null);
    setMyttStatus(null);
    setMyttMessage(null);
    setGrants([]);
    setGrantMessage(null);

    await setApiTarget(target);

    // The cache keys contain the base URL, still everything should be reloaded after the switch.
    await invalidateApiCache();

    setApiTargetState(getApiTarget());
    setApiBaseUrl(getApiBaseUrl());
  }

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

  async function handleRegister() {
    setAuthMessage(null);

    // Same rules as in the backend so a typo costs no request and is explained immediately.
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (trimmedUsername.length < 2 || trimmedUsername.length > 32) {
      setAuthMessage(t('errors.invalidUsernameLength'));
      return;
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUsername)) {
      setAuthMessage(t('errors.invalidUsernameChars'));
      return;
    }

    if (password.length < 8) {
      setAuthMessage(t('errors.passwordTooShort'));
      return;
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthMessage(t('errors.invalidEmail'));
      return;
    }

    setAuthLoading('register');

    try {
      const registeredUser = await register({
        username: username.trim(),
        password,
        email: email.trim() || undefined,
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
    setMyttMessage(null);
    setMyttStatus(null);
    setGrantMessage(null);
    setGrants([]);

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
      setMyttMessage(null);
      setMyttStatus(null);
      setGrantMessage(null);
      setGrants([]);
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

  async function handleCheckMyttStatus() {
    setMyttLoading('status');
    setMyttMessage(null);

    try {
      const local = await hasLocalMyttSession();

      // Without an app account there is no server status, then only the session on the device counts.
      if (!isAuthenticated) {
        setMyttStatus(local ? getLocalStatusView(t) : normalizeMyttStatus({}, t));
        return;
      }

      try {
        const view = normalizeMyttStatus(await getMyttStatus(), t);

        setMyttStatus(local && !view.hasSession ? getLocalStatusView(t) : view);
      } catch (error) {
        // Without an app account there is no server status, the session on the device counts anyway.
        if (!local) throw error;

        setMyttStatus(getLocalStatusView(t));
      }
    } catch (error) {
      setMyttStatus(null);
      setMyttMessage(messageOf(error, t, 'settings.statusLoadError'));
    } finally {
      setMyttLoading(null);
    }
  }

  async function handleLoadGrants() {
    setGrantLoading('load');
    setGrantMessage(null);

    try {
      const response = await getMyttGrants();
      setGrants(normalizeGrants(response));
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantsLoadError'));
    } finally {
      setGrantLoading(null);
    }
  }

  async function handleCreateGrant() {
    setGrantMessage(null);

    let meNuid: string | null;

    // What is shared is the state the device fetches from myTischtennis: for that the connection on the
    // device, the own player and the consent are needed. All of that is settled before the spinner so the
    // button does not spin while the app waits for an answer in the dialog.
    try {
      if (!(await getLocalMyttCookie())) {
        setGrantMessage(t('settings.shareNeedsConnect'));
        return;
      }

      meNuid = await getMePlayerNuid();

      if (!meNuid) {
        setGrantMessage(t('settings.shareNeedsPlayer'));
        return;
      }

      if (!(await hasSnapshotConsent()) && !(await confirmSnapshotSharing(t))) return;
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantCreateError'));
      return;
    }

    setGrantLoading('create');

    try {
      await createMyttGrant({
        granteeUsername: grantUsername.trim(),
        scopes: ['ttr:read', 'ttr_history:read'],
      });

      forgetSharingStatus();

      setGrantUsername('');
      setGrantMessage(t('settings.grantCreated'));

      const response = await getMyttGrants();
      setGrants(normalizeGrants(response));

      // The recipient should not wait for the next start: fetch and upload now.
      try {
        const history = await ttApi.getPlayerTtrHistory(meNuid);
        const result = await uploadOwnSnapshot({ nuid: meNuid, history, force: true });

        if (result === 'failed') setGrantMessage(t('settings.shareUploadFailed'));
      } catch {
        setGrantMessage(t('settings.shareUploadFailed'));
      }
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantCreateError'));
    } finally {
      setGrantLoading(null);
    }
  }

  async function handleRevokeGrant(grantId: string) {
    setDeletingGrantId(grantId);
    setGrantMessage(null);

    try {
      await revokeMyttGrant(grantId);
      forgetSharingStatus();
      setGrants((current) => current.filter((grant) => grant.id !== grantId));
      setGrantMessage(t('settings.grantRemoved'));
    } catch (error) {
      setGrantMessage(messageOf(error, t, 'settings.grantRemoveError'));
    } finally {
      setDeletingGrantId(null);
    }
  }

  async function handleSelectMePlayer(nuid: string, name?: string) {
    const saved = await setMePlayerNuid(nuid);
    await setMePlayerName(name);
    setSavedMeNuid(saved);
    setSavedMeName(name?.trim() || null);
  }

  async function handleClearMeNuid() {
    await clearMePlayerNuid();
    setSavedMeNuid(null);
    setSavedMeName(null);
  }

  // Load status and grants directly so the rows in the settings can show them.
  useEffect(() => {
    // The connection to myTischtennis needs no account, grants do.
    handleCheckMyttStatus().catch(() => undefined);

    if (!isAuthenticated) {
      setGrants([]);
      return;
    }

    handleLoadGrants().catch(() => undefined);
    // Only reload on login and logout
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // Check the server status for the "Server" row once per backend
  useEffect(() => {
    if (!apiBaseUrl) return;
    checkHealth().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  async function handleSaveMeClub() {
    setMeClubLoading('save');
    setMeClubMessage(null);

    try {
      const parsed = parseClubIdInput(clubIdInput);

      if (!parsed) {
        throw new Error(t('settings.clubFormatError'));
      }

      const displayName = clubNameInput.trim();

      const saved = await saveMeClub({
        organization: parsed.organization,
        clubNumber: parsed.clubNumber,
        title: displayName || undefined,
        clubName: displayName || undefined,
      });

      setSavedMeClub(saved);
      setClubIdInput(formatClubId(saved));
      setClubNameInput(getClubDisplayName(saved));
      setMeClubMessage(t('settings.clubSaved'));
    } catch (error) {
      setMeClubMessage(messageOf(error, t, 'settings.clubSaveError'));
    } finally {
      setMeClubLoading(null);
    }
  }

  // Take the club directly from the search
  async function handleSelectMeClub(club: NormalizedClub) {
    if (!club.organization || !club.clubNumber) {
      throw new Error(t('settings.clubSaveError'));
    }

    const saved = await saveMeClub({
      organization: club.organization,
      clubNumber: club.clubNumber,
      title: club.name,
      clubName: club.name,
      state: club.state,
    });

    setSavedMeClub(saved);
    setClubIdInput(formatClubId(saved));
    setClubNameInput(getClubDisplayName(saved));
    setMeClubMessage(null);
  }

  async function handleClearMeClub() {
    setMeClubLoading('clear');
    setMeClubMessage(null);

    try {
      await clearMeClub();
      setSavedMeClub(null);
      setClubIdInput('');
      setClubNameInput('');
      setMeClubMessage(t('settings.clubRemoved'));
    } catch (error) {
      setMeClubMessage(messageOf(error, t, 'settings.clubRemoveError'));
    } finally {
      setMeClubLoading(null);
    }
  }

  function openSavedMeClub() {
    if (!savedMeClub) return;

    router.push({
      pathname: '/(tabs)/club/[clubKey]',
      params: {
        clubKey: `${savedMeClub.organization}-${savedMeClub.clubNumber}`,
        organization: savedMeClub.organization,
        clubNumber: savedMeClub.clubNumber,
        title: savedMeClub.title ?? savedMeClub.clubName ?? t('settings.clubSavedTitle'),
        clubName: savedMeClub.clubName ?? savedMeClub.title ?? '',
        state: savedMeClub.state ?? '',
        season: savedMeClub.season ?? '',
      },
    });
  }

  function openSavedMeProfile() {
    if (!savedMeNuid) return;

    router.push({
      pathname: '/(tabs)/player/[nuid]',
      params: {
        nuid: savedMeNuid,
        title: savedMeName ?? t('home.profileFallback'),
        clubName: savedMeClub?.clubName ?? savedMeClub?.title ?? '',
        organization: savedMeClub?.organization ?? '',
        clubNumber: savedMeClub?.clubNumber ?? '',
      },
    });
  }

  const canSubmitAuth = username.trim().length >= 2 && password.length >= 8;
  const canCreateGrant = grantUsername.trim().length >= 2;

  return {
    colors,
    mode,
    setMode,
    backgroundImageUri,
    language,
    setLanguage,
    t,
    user,
    isAuthenticated,
    health,
    healthOk,
    checking,
    apiTarget,
    apiBaseUrl,
    handleChangeApiTarget,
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
    myttStatus,
    myttMessage,
    myttLoading,
    grants,
    grantUsername,
    setGrantUsername,
    grantMessage,
    grantLoading,
    deletingGrantId,
    savedMeNuid,
    savedMeName,
    clubIdInput,
    setClubIdInput,
    clubNameInput,
    setClubNameInput,
    savedMeClub,
    meClubMessage,
    meClubLoading,
    backgroundMessage,
    backgroundLoading,
    eventsWidgetEnabled,
    handleToggleEventsWidget,
    rankBadgesEnabled,
    handleToggleRankBadges,
    ttrGoal,
    birthYear,
    handleSaveBirthYear,
    handleSaveTtrGoal,
    handleClearTtrGoal,
    notificationSettings,
    handleToggleNotification,
    handleToggleNotificationTeam,
    handleToggleNotificationFavoriteTeam,
    favoriteTeams,
    handleCloseNotificationTeams,
    handleToggleReminderLead,
    draftAccent,
    handlePreviewAccent,
    handleApplyAccent,
    handleResetAccentPreview,
    handlePickBackgroundImage,
    handleClearBackgroundImage,
    checkHealth,
    cacheMessage,
    handleClearCache,
    handleLogin,
    handleRegister,
    handleSaveEmail,
    openForgotPassword,
    openEnterResetCode,
    handleLogout,
    handleDeleteAccount,
    handleCheckMyttStatus,
    handleLoadGrants,
    handleCreateGrant,
    handleRevokeGrant,
    handleSelectMePlayer,
    handleClearMeNuid,
    handleSaveMeClub,
    handleSelectMeClub,
    handleClearMeClub,
    openSavedMeClub,
    openSavedMeProfile,
    canSubmitAuth,
    canCreateGrant,
  };
}

export type SettingsController = ReturnType<typeof useSettings>;
