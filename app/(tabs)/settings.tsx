import { useState } from 'react';
import { ScrollView } from 'react-native';

import { Button } from '@/src/components/Button';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import {
  AboutSection,
  AccentSheet,
  AccountSheet,
  AppearanceSection,
  BackendSheet,
  BackgroundSheet,
  BirthYearSheet,
  ConnectionsSection,
  DebugSection,
  DebugSheet,
  GrantsSheet,
  LanguageSheet,
  MeClubSheet,
  MyttConnectSheet,
  NotificationsSection,
  NotificationTeamsSheet,
  ProfileSection,
  ReminderLeadSheet,
  sectionStyles,
  SystemSection,
  TtrGoalSheet,
} from '../../src/features/settings/components';
import { useSettings } from '../../src/features/settings/hooks/useSettings';
import type { SettingsSheetId } from '../../src/features/settings/types';

export default function SettingsScreen() {
  const settings = useSettings();
  const [sheet, setSheet] = useState<SettingsSheetId | null>(null);

  const {
    t,
    isAuthenticated,
    authLoading,
    handleLogout,
    savedMeNuid,
    birthYear,
    handleSaveBirthYear,
    handleSelectMePlayer,
    handleClearMeNuid,
    handleCloseNotificationTeams,
  } = settings;

  const closeSheet = () => setSheet(null);
  const section = { settings, openSheet: setSheet };

  return (
    <Screen>
      <ScrollView contentContainerStyle={sectionStyles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title={t('settings.title')} />

        <ProfileSection {...section} />
        <ConnectionsSection {...section} />
        <AppearanceSection {...section} />
        <NotificationsSection {...section} />
        <SystemSection {...section} />
        <AboutSection settings={settings} />
        <DebugSection {...section} />

        {isAuthenticated ? (
          <Button
            variant="outline"
            icon="log-out-outline"
            loading={authLoading === 'logout'}
            onPress={() => {
              handleLogout().catch(() => undefined);
            }}
          >
            {t('settings.logout')}
          </Button>
        ) : null}
      </ScrollView>

      <PlayerPickerSheet
        visible={sheet === 'mePlayer'}
        title={t('picker.meTitle')}
        onClose={closeSheet}
        onSelect={(selection) => handleSelectMePlayer(selection.nuid, selection.name)}
        clearLabel={savedMeNuid ? t('settings.removeMe') : undefined}
        onClear={savedMeNuid ? handleClearMeNuid : undefined}
      />

      <LanguageSheet settings={settings} visible={sheet === 'language'} onClose={closeSheet} />
      <ReminderLeadSheet settings={settings} visible={sheet === 'notificationLead'} onClose={closeSheet} />
      <NotificationTeamsSheet
        settings={settings}
        visible={sheet === 'notificationTeams'}
        onClose={() => {
          closeSheet();
          handleCloseNotificationTeams();
        }}
      />
      <MeClubSheet settings={settings} visible={sheet === 'meClub'} onClose={closeSheet} />
      <TtrGoalSheet settings={settings} visible={sheet === 'ttrGoal'} onClose={closeSheet} />
      <BirthYearSheet visible={sheet === 'birthYear'} onClose={closeSheet} birthYear={birthYear} onSave={handleSaveBirthYear} />
      <AccountSheet settings={settings} visible={sheet === 'account'} onClose={closeSheet} />
      <MyttConnectSheet settings={settings} visible={sheet === 'mytt'} onClose={closeSheet} />
      <GrantsSheet settings={settings} visible={sheet === 'grants'} onClose={closeSheet} />
      <AccentSheet settings={settings} visible={sheet === 'accent'} onClose={closeSheet} />
      <BackgroundSheet settings={settings} visible={sheet === 'background'} onClose={closeSheet} />
      <BackendSheet settings={settings} visible={sheet === 'backend'} onClose={closeSheet} />
      <DebugSheet settings={settings} visible={sheet === 'debug'} onClose={closeSheet} />
    </Screen>
  );
}
