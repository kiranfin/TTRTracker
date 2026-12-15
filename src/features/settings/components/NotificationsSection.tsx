import { Linking, View } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SwitchRow } from '@/src/components/SwitchRow';
import { isLiveFollowSupported, openDeveloperOptions, openPromotionSettings } from '@/src/features/live-follow/api';
import { useLiveUpdatesAllowed, useSamsungNowBarMode } from '@/src/features/live-follow/useFollowState';
import type { SettingsSectionProps } from '../types';
import { REMINDER_LEAD_OPTIONS } from '../utils';
import { sectionStyles } from './sectionStyles';
import { RowIcon, RowValue, StatusBadge } from './SettingsRows';

type MatchNotificationKey = 'matchReminder' | 'matchMoved' | 'matchResult';

/** Notification switches, the teams and reminder times they apply to, and the live update system settings. */
export function NotificationsSection({ settings, openSheet }: SettingsSectionProps) {
  const liveUpdatesAllowed = useLiveUpdatesAllowed();
  const nowBarMode = useSamsungNowBarMode();
  const { t, myttStatus, savedMeNuid, savedMeClub, notificationSettings, favoriteTeams, handleToggleNotification } = settings;

  const myttConnected = Boolean(myttStatus?.hasSession && !myttStatus.expired);

  // What a switch needs before it can do anything. If it is missing, the hint replaces the description.
  const needsMytt = !myttConnected ? t('settings.notifNeedsMytt') : null;
  const needsPlayer = !savedMeNuid ? t('settings.notifNeedsPlayer') : null;
  const needsClub = !savedMeClub ? t('settings.notifNeedsClub') : null;
  const ttrBlocker = needsMytt ?? needsPlayer;
  // Without a club, a favorite team works too.
  const matchBlocker = needsClub && favoriteTeams.length === 0 ? needsClub : null;

  const showTeamRows = notificationSettings.matchReminder || notificationSettings.matchMoved || notificationSettings.matchResult;
  // Only favorites that still exist count (a removed star leaves its id in the settings).
  const selectedTeamCount =
    notificationSettings.teamIds.length +
    favoriteTeams.filter((item) => notificationSettings.favoriteTeamIds.includes(item.params?.teamId || item.id)).length;
  const selectedLeads = REMINDER_LEAD_OPTIONS.filter((option) => notificationSettings.reminderLeads.includes(option.value));
  const reminderLeadLabel =
    selectedLeads.length === 1 ? t(selectedLeads[0].labelKey) : t('settings.notifLeadMany', { count: selectedLeads.length });

  // Whoever switches on match reminder, move or result picks the teams right away.
  async function toggleMatchNotification(key: MatchNotificationKey, next: boolean) {
    const switched = await handleToggleNotification(key, next);

    if (switched && next && selectedTeamCount === 0) openSheet('notificationTeams');
  }

  function openNowBarSettings() {
    if (nowBarMode !== 'automation') {
      openDeveloperOptions();

      return;
    }

    // Without developer options the Now Bar runs through Samsung's Gemini route. Say briefly how it works without.
    appAlert(t('settings.nowBarRow'), t('settings.nowBarGeminiHint'), [
      { text: t('liveFollow.promotionLater'), style: 'cancel' },
      { text: t('liveFollow.promotionOpen'), onPress: () => openDeveloperOptions() },
    ]);
  }

  function matchSwitch(key: MatchNotificationKey, icon: 'alarm-outline' | 'swap-horizontal-outline' | 'trophy-outline', title: string, description: string) {
    const value = notificationSettings[key];

    return (
      <SwitchRow
        leading={<RowIcon icon={icon} />}
        title={title}
        subtitle={matchBlocker ?? description}
        value={value}
        disabled={Boolean(matchBlocker) && !value}
        onValueChange={(next) => {
          toggleMatchNotification(key, next).catch(() => undefined);
        }}
      />
    );
  }

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupNotifications')} />

      <ListGroup>
        <SwitchRow
          leading={<RowIcon icon="ttr" />}
          title={t('settings.notifTtr')}
          subtitle={ttrBlocker ?? t('settings.notifTtrDescription')}
          value={notificationSettings.ttr}
          disabled={Boolean(ttrBlocker) && !notificationSettings.ttr}
          onValueChange={(next) => {
            handleToggleNotification('ttr', next).catch(() => undefined);
          }}
        />

        {matchSwitch('matchReminder', 'alarm-outline', t('settings.notifMatchReminder'), t('settings.notifMatchReminderDescription'))}

        <SwitchRow
          leading={<RowIcon icon="ribbon-outline" />}
          title={t('settings.notifQttr')}
          subtitle={needsPlayer ?? t('settings.notifQttrDescription')}
          value={notificationSettings.qttr}
          disabled={Boolean(needsPlayer) && !notificationSettings.qttr}
          onValueChange={(next) => {
            handleToggleNotification('qttr', next).catch(() => undefined);
          }}
        />

        {matchSwitch('matchMoved', 'swap-horizontal-outline', t('settings.notifMatchMoved'), t('settings.notifMatchMovedDescription'))}
        {matchSwitch('matchResult', 'trophy-outline', t('settings.notifMatchResult'), t('settings.notifMatchResultDescription'))}

        {showTeamRows ? (
          <ListRow
            leading={<RowIcon icon="team" />}
            title={t('settings.notifTeamsRow')}
            trailing={
              <RowValue>
                {selectedTeamCount > 0 ? t('settings.notifTeamsCount', { count: selectedTeamCount }) : t('settings.notifTeamsNone')}
              </RowValue>
            }
            onPress={() => openSheet('notificationTeams')}
          />
        ) : null}

        {notificationSettings.matchReminder ? (
          <ListRow
            leading={<RowIcon icon="time-outline" />}
            title={t('settings.notifLeadRow')}
            trailing={<RowValue>{reminderLeadLabel}</RowValue>}
            onPress={() => openSheet('notificationLead')}
          />
        ) : null}

        {isLiveFollowSupported && liveUpdatesAllowed !== null ? (
          <ListRow
            leading={<RowIcon icon="live" />}
            title={t('settings.liveUpdatesRow')}
            subtitle={t('settings.liveUpdatesCaption')}
            trailing={
              <StatusBadge
                label={liveUpdatesAllowed ? t('settings.liveUpdatesOn') : t('settings.liveUpdatesOff')}
                tone={liveUpdatesAllowed ? 'pos' : 'neutral'}
              />
            }
            onPress={() => openPromotionSettings()}
          />
        ) : null}

        {isLiveFollowSupported && nowBarMode !== 'none' ? (
          <ListRow
            leading={<RowIcon icon="phone-portrait-outline" />}
            title={t('settings.nowBarRow')}
            subtitle={t('settings.nowBarCaption')}
            trailing={<RowValue>{t(`settings.nowBar_${nowBarMode}`)}</RowValue>}
            onPress={openNowBarSettings}
          />
        ) : null}

        {isLiveFollowSupported ? (
          <ListRow
            leading={<RowIcon icon="battery-half-outline" />}
            title={t('settings.batteryRow')}
            subtitle={t('settings.batteryCaption')}
            onPress={() => {
              Linking.openSettings().catch(() => undefined);
            }}
          />
        ) : null}
      </ListGroup>
    </View>
  );
}
