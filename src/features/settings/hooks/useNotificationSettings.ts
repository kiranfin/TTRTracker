import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { applyNotificationSettings } from '@/src/features/notifications/apply';
import { requestNotificationPermission, showPermissionDeniedAlert } from '@/src/features/notifications/permissions';
import { getFavorites, type FavoriteItem } from '@/src/storage/favorites';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  REMINDER_LEADS,
  updateNotificationSettings,
  updateNotificationState,
  type NotificationSettings,
  type ReminderLead,
} from '@/src/storage/notifications';
import type { Translate } from './types';

type NotificationSwitch = 'ttr' | 'matchReminder' | 'qttr' | 'matchMoved' | 'matchResult';

// When switching on, the baseline starts anew, otherwise a message would come for everything that happened
// since switching off.
const NOTIFICATION_BASELINE_RESET = {
  ttr: { lastTtr: undefined, lastTtrCheckDay: undefined },
  qttr: { lastQttr: undefined, lastQttrPeriod: undefined, lastQttrCheckDay: undefined },
  matchMoved: { knownMeetings: null },
  matchResult: { resultBaseline: null, notifiedResults: [] as string[] },
  matchReminder: {},
} as const;

/** Notification switches, reminder times and the team choice of the settings screen. */
export function useNotificationSettings(t: Translate) {
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  // The choice of teams is only applied when the sheet closes, not after every tap.
  const teamsDirty = useRef(false);
  // Teams saved as favorites. They can be chosen in addition to the club teams.
  const [favoriteTeams, setFavoriteTeams] = useState<FavoriteItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([getNotificationSettings(), getFavorites()])
        .then(([storedNotifications, storedFavorites]) => {
          if (!active) return;

          setNotificationSettings(storedNotifications);
          setFavoriteTeams(storedFavorites.filter((item) => item.type === 'team'));
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, []),
  );

  // Returns true if the switch was changed. Without permission it stays off and a hint appears.
  async function handleToggleNotification(key: NotificationSwitch, next: boolean) {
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

  async function toggleTeamId(field: 'teamIds' | 'favoriteTeamIds', teamId: string) {
    const previous = notificationSettings;
    const current = previous[field];
    const next = current.includes(teamId) ? current.filter((id) => id !== teamId) : [...current, teamId];

    setNotificationSettings({ ...previous, [field]: next });

    try {
      setNotificationSettings(await updateNotificationSettings({ [field]: next }));
      // For newly chosen teams the reschedule baseline starts anew.
      await updateNotificationState({ knownMeetings: null, resultBaseline: null });
      teamsDirty.current = true;
    } catch {
      setNotificationSettings(previous);
    }
  }

  function handleToggleNotificationTeam(teamId: string) {
    return toggleTeamId('teamIds', teamId);
  }

  // Like handleToggleNotificationTeam, only for favorite teams (teamId of the favorite).
  function handleToggleNotificationFavoriteTeam(teamId: string) {
    return toggleTeamId('favoriteTeamIds', teamId);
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

  return {
    notificationSettings,
    handleToggleNotification,
    handleToggleNotificationTeam,
    handleToggleNotificationFavoriteTeam,
    favoriteTeams,
    handleCloseNotificationTeams,
    handleToggleReminderLead,
  };
}
