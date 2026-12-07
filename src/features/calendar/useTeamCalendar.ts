import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';

import { useI18n } from '@/src/i18n/I18nProvider';
import type { TeamScheduleMatch } from '@/src/features/team-details/types';
import { useTheme } from '@/src/theme/ThemeProvider';
import { ensureCalendarPermission, countSyncableMatches, hasTeamSchedule, removeTeamSchedule, syncTeamSchedule, type TeamRef } from './syncTeam';

/** Der ganze Spielplan einer Mannschaft im Kalender: Zustand und die beiden Aktionen für die Spielplan Seite. */
export function useTeamCalendar(team: TeamRef, matches: TeamScheduleMatch[]) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [tracked, setTracked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    hasTeamSchedule(team.teamId)
      .then((value) => {
        if (active) setTracked(value);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [team.teamId]);

  const sync = useCallback(async () => {
    if (busy) return;

    setBusy(true);

    try {
      if ((await ensureCalendarPermission()) === 'denied') {
        appAlert(t('calendar.permissionTitle'), t('calendar.permissionBody'), [
          { text: t('calendar.cancel'), style: 'cancel' },
          { text: t('calendar.openSettings'), onPress: () => void Linking.openSettings() },
        ]);

        return;
      }

      const result = await syncTeamSchedule(team, matches, t, colors.primary);

      setTracked(await hasTeamSchedule(team.teamId));
      appAlert(t('calendar.syncedTitle'), t('calendar.syncedBody', result));
    } catch {
      appAlert(t('errors.actionFailed'));
    } finally {
      setBusy(false);
    }
  }, [busy, colors.primary, matches, t, team]);

  const remove = useCallback(async () => {
    if (busy) return;

    setBusy(true);

    try {
      // Ohne Berechtigung lässt sich nichts löschen, die Zuordnung bliebe dann stehen
      if ((await ensureCalendarPermission()) === 'denied') {
        appAlert(t('calendar.permissionTitle'), t('calendar.permissionBody'));

        return;
      }

      const count = await removeTeamSchedule(team.teamId);

      setTracked(false);
      appAlert(t('calendar.removedTitle'), t('calendar.removedBody', { count }));
    } catch {
      appAlert(t('errors.actionFailed'));
    } finally {
      setBusy(false);
    }
  }, [busy, t, team.teamId]);

  return { tracked, busy, sync, remove, available: countSyncableMatches(matches) > 0 };
}
