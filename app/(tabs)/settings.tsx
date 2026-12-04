import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';

import { useDebugStats } from '@/src/api/debugStats';
import { Avatar } from '@/src/components/Avatar';
import { ClubLogo } from '@/src/components/ClubLogo';
import { BottomSheet } from '@/src/components/BottomSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { PlayerPickerSheet } from '@/src/components/PlayerPickerSheet';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { isLiveFollowSupported, openDeveloperOptions, openPromotionSettings } from '@/src/features/live-follow/api';
import { useLiveUpdatesAllowed, useSamsungNowBarMode } from '@/src/features/live-follow/useFollowState';
import { setDebugMode, useDebugMode } from '@/src/debug/debugMode';
import { languageOptions } from '@/src/i18n';
import { ThemeMode, useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { hapticSuccess } from '@/src/utils/haptics';
import {
  AccentSheet,
  AccountSheet,
  BackendSheet,
  BackgroundSheet,
  BirthYearSheet,
  DebugSheet,
  GrantsSheet,
  MeClubSheet,
  MyttConnectSheet,
  NotificationTeamsSheet,
  TtrGoalSheet,
} from '../../src/features/settings/components';
import { useSettings } from '../../src/features/settings/hooks/useSettings';
import { styles } from '../../src/features/settings/styles';
import { getClubDisplayName } from '../../src/features/settings/utils';

type SheetId =
  | 'mePlayer'
  | 'meClub'
  | 'ttrGoal'
  | 'birthYear'
  | 'account'
  | 'mytt'
  | 'grants'
  | 'accent'
  | 'background'
  | 'backend'
  | 'debug'
  | 'language'
  | 'notificationTeams'
  | 'notificationLead';

const REMINDER_LEAD_OPTIONS = [
  { value: 'dayBefore18', labelKey: 'settings.notifLeadDayBefore18' },
  { value: 'hours3', labelKey: 'settings.notifLeadHours3' },
  { value: 'hours1', labelKey: 'settings.notifLeadHours1' },
  { value: 'start', labelKey: 'settings.notifLeadStart' },
] as const;

// Gleiche Vorschläge wie im Design; eigene Farben gibt es weiter im Akzent-Sheet.
const ACCENT_PRESETS = [
  { hex: '#2563eb', labelKey: 'settings.accentBlue' },
  { hex: '#0f766e', labelKey: 'settings.accentTeal' },
  { hex: '#7c3aed', labelKey: 'settings.accentViolet' },
  { hex: '#ea580c', labelKey: 'settings.accentOrange' },
] as const;

function IconTile({ icon }: { icon: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.iconTile, { backgroundColor: colors.soft }]}>
        <Ionicons name={icon} size={18} color={colors.text} />
      </View>
  );
}

function StatusValue({ label, tone }: { label: string; tone: 'ok' | 'off' | 'neutral' }) {
  const { colors } = useTheme();
  const dotColor = tone === 'ok' ? colors.positive : tone === 'off' ? colors.negative : colors.mutedText;

  return (
      <View style={styles.statusValue}>
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        <Text style={[typography.meta, styles.rowValue, { color: colors.mutedText }]}>{label}</Text>
      </View>
  );
}

function RowValue({ children }: { children: string }) {
  const { colors } = useTheme();

  return (
      <Text style={[typography.meta, styles.rowValue, { color: colors.mutedText }]} numberOfLines={1}>
        {children}
      </Text>
  );
}

type NotificationRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  caption: string;
  value: boolean;
  // Aus und ohne Voraussetzung: der Schalter lässt sich nicht einschalten. Ein eingeschalteter bleibt bedienbar.
  blocked: boolean;
  onChange: (next: boolean) => void;
};

function NotificationRow({ icon, title, caption, value, blocked, onChange }: NotificationRowProps) {
  const { colors } = useTheme();
  const disabled = blocked && !value;

  return (
      <View style={[styles.inlineRow, disabled && { opacity: 0.6 }]}>
        <IconTile icon={icon} />
        <View style={styles.inlineTitle}>
          <Text style={[typography.body, { color: colors.text }]}>{title}</Text>
          <Text style={[typography.caption, { color: colors.mutedText }]}>{caption}</Text>
        </View>
        <Switch
            value={value}
            disabled={disabled}
            onValueChange={onChange}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#ffffff"
        />
      </View>
  );
}

export default function SettingsScreen() {
  const settings = useSettings();
  const { accent, setAccent } = useTheme();
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const liveUpdatesAllowed = useLiveUpdatesAllowed();
  const nowBarMode = useSamsungNowBarMode();
  const { quota } = useDebugStats();
  const debugMode = useDebugMode();
  const versionTaps = useRef<number[]>([]);

  const {
    colors,
    mode,
    setMode,
    language,
    setLanguage,
    t,
    user,
    isAuthenticated,
    healthOk,
    checking,
    myttStatus,
    grants,
    savedMeNuid,
    savedMeName,
    savedMeClub,
    backgroundImageUri,
    eventsWidgetEnabled,
    handleToggleEventsWidget,
    rankBadgesEnabled,
    handleToggleRankBadges,
    ttrGoal,
    birthYear,
    handleSaveBirthYear,
    notificationSettings,
    favoriteTeams,
    handleToggleNotification,
    handleCloseNotificationTeams,
    handleToggleReminderLead,
    authLoading,
    handleLogout,
    handleSelectMePlayer,
    handleClearMeNuid,
    openSavedMeProfile,
  } = settings;

  const closeSheet = () => setSheet(null);
  const version = Constants.expoConfig?.version ?? '';

  // Drei schnelle Taps auf die Version blenden den Debug Bereich ein oder aus.
  const handleVersionTap = () => {
    const now = Date.now();

    versionTaps.current = [...versionTaps.current.filter((at) => now - at <= 1500), now];

    if (versionTaps.current.length < 3) return;

    versionTaps.current = [];
    setDebugMode(!debugMode);
    hapticSuccess();
    appAlert(debugMode ? t('settings.debugHidden') : t('settings.debugShown'));
  };
  const clubName = savedMeClub ? getClubDisplayName(savedMeClub) : '';
  const languageLabel = t(languageOptions.find((option) => option.value === language)?.labelKey ?? 'settings.german');
  const myttConnected = Boolean(myttStatus?.hasSession && !myttStatus.expired);

  // Was ein Schalter braucht, damit er etwas tun kann. Ist es nicht da, steht es statt der Beschreibung darunter.
  const needsMytt = !myttConnected ? t('settings.notifNeedsMytt') : null;
  const needsPlayer = !savedMeNuid ? t('settings.notifNeedsPlayer') : null;
  const needsClub = !savedMeClub ? t('settings.notifNeedsClub') : null;
  const ttrBlocker = needsMytt ?? needsPlayer;
  // Ohne Verein geht es auch mit einer Favoriten Mannschaft.
  const matchBlocker = needsClub && favoriteTeams.length === 0 ? needsClub : null;
  const showTeamRows =
      notificationSettings.matchReminder || notificationSettings.matchMoved || notificationSettings.matchResult;
  // Nur Favoriten zählen, die es noch gibt (ein entfernter Stern lässt seine ID in den Einstellungen zurück).
  const selectedTeamCount =
      notificationSettings.teamIds.length +
      favoriteTeams.filter((item) => notificationSettings.favoriteTeamIds.includes(item.params?.teamId || item.id)).length;
  const selectedLeads = REMINDER_LEAD_OPTIONS.filter((option) => notificationSettings.reminderLeads.includes(option.value));
  const reminderLeadLabel =
      selectedLeads.length === 1
          ? t(selectedLeads[0].labelKey)
          : t('settings.notifLeadMany', { count: selectedLeads.length });

  // Wer Spielerinnerung, Verlegung oder Endergebnis einschaltet, wählt gleich die Mannschaften.
  async function toggleMatchNotification(key: 'matchReminder' | 'matchMoved' | 'matchResult', next: boolean) {
    const switched = await handleToggleNotification(key, next);

    if (switched && next && selectedTeamCount === 0) setSheet('notificationTeams');
  }

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: t('settings.themeLight') },
    { value: 'dark', label: t('settings.themeDark') },
    { value: 'system', label: t('settings.themeSystem') },
  ];

  return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ScreenHeader title={t('settings.title')} />

          <Pressable
              accessibilityRole="button"
              onPress={savedMeNuid ? openSavedMeProfile : () => setSheet('mePlayer')}
              style={({ pressed }) => [
                styles.profileCard,
                { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
              ]}
          >
            {savedMeNuid ? (
                <Avatar name={savedMeName} size={52} tone="accent" />
            ) : (
                <Avatar icon="person-add-outline" size={52} tone="accent" />
            )}

            <View style={styles.profileText}>
              <Text style={[typography.section, { color: colors.text }]} numberOfLines={1}>
                {savedMeNuid ? savedMeName ?? t('settings.meFallbackName') : t('settings.meNotSetTitle')}
              </Text>
              <Text style={[typography.meta, { color: colors.mutedText }]} numberOfLines={1}>
                {savedMeNuid
                    ? clubName
                        ? t('settings.meSubtitleWithClub', { club: clubName })
                        : t('settings.meSubtitle')
                    : t('settings.meNotSetSubtitle')}
              </Text>
            </View>

            <Pressable
                accessibilityRole="button"
                onPress={() => setSheet('mePlayer')}
                style={({ pressed }) => [styles.changePill, { backgroundColor: colors.soft, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[typography.metaStrong, { color: colors.text }]}>
                {savedMeNuid ? t('settings.change') : t('settings.setUp')}
              </Text>
            </Pressable>
          </Pressable>

          <ListGroup>
            <ListRow
                leading={
                  savedMeClub ? (
                      <ClubLogo organization={savedMeClub.organization} clubNumber={savedMeClub.clubNumber} size={32} />
                  ) : (
                      <IconTile icon="business-outline" />
                  )
                }
                title={t('settings.myClub')}
                trailing={<RowValue>{clubName || t('settings.notSet')}</RowValue>}
                onPress={() => setSheet('meClub')}
            />
            <ListRow
                leading={<IconTile icon="flag-outline" />}
                title={t('settings.ttrGoal')}
                trailing={<RowValue>{ttrGoal === null ? t('settings.notSet') : String(ttrGoal)}</RowValue>}
                onPress={() => setSheet('ttrGoal')}
            />
            <ListRow
                leading={<IconTile icon="calendar-number-outline" />}
                title={t('settings.birthYear')}
                trailing={<RowValue>{birthYear === null ? t('settings.notSet') : String(birthYear)}</RowValue>}
                onPress={() => setSheet('birthYear')}
            />
          </ListGroup>

          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupConnections')} />
            <ListGroup>
              {/* myTischtennis zuerst: die Verbindung braucht kein App-Konto, das Konto ist nur fürs Teilen. */}
              <ListRow
                  leading={<IconTile icon="link-outline" />}
                  title="myTischtennis"
                  trailing={
                    <StatusValue
                        label={myttConnected ? t('settings.connected') : t('settings.notConnected')}
                        tone={myttStatus ? (myttConnected ? 'ok' : 'off') : 'neutral'}
                    />
                  }
                  onPress={() => setSheet('mytt')}
              />
              <ListRow
                  leading={<IconTile icon="person-outline" />}
                  title={isAuthenticated ? t('settings.signedIn') : t('settings.signIn')}
                  trailing={<RowValue>{isAuthenticated && user ? user.username : t('settings.notLoggedIn')}</RowValue>}
                  onPress={() => setSheet('account')}
              />
              {/* Ohne Konto bleibt die Zeile sichtbar, damit man sieht, wofür das Konto da ist. Sie führt dann zur Anmeldung. */}
              <ListRow
                  leading={<IconTile icon="people-outline" />}
                  title={t('settings.grantsRow')}
                  trailing={
                    <RowValue>
                      {!isAuthenticated
                          ? t('settings.grantsNeedAccount')
                          : grants.length > 0
                              ? t('settings.grantsCount', { count: grants.length })
                              : t('settings.grantsNone')}
                    </RowValue>
                  }
                  onPress={() => setSheet(isAuthenticated ? 'grants' : 'account')}
              />
            </ListGroup>
            {!isAuthenticated ? (
                <Text style={[typography.caption, { color: colors.mutedText }]}>{t('settings.accountOptionalHint')}</Text>
            ) : null}
          </View>

          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupAppearance')} />
            <ListGroup>
              <View style={styles.inlineRow}>
                <IconTile icon="moon-outline" />
                <Text style={[typography.body, styles.inlineTitle, { color: colors.text }]}>{t('settings.theme')}</Text>
                <View style={styles.inlineSegment}>
                  <SegmentedTabs
                      compact
                      value={mode}
                      onChange={(value) => {
                        setMode(value).catch(() => undefined);
                      }}
                      options={themeOptions}
                  />
                </View>
              </View>

              <View style={styles.inlineRow}>
                <IconTile icon="color-palette-outline" />
                <Text style={[typography.body, styles.inlineTitle, { color: colors.text }]}>{t('settings.accentColor')}</Text>
                <View style={styles.swatchRow}>
                  {ACCENT_PRESETS.map((preset) => {
                    const active = accent.toLowerCase() === preset.hex;

                    return (
                        <Pressable
                            key={preset.hex}
                            accessibilityRole="button"
                            accessibilityLabel={t(preset.labelKey)}
                            accessibilityState={{ selected: active }}
                            onPress={() => {
                              setAccent(preset.hex).catch(() => undefined);
                            }}
                            style={[
                              styles.swatch,
                              { backgroundColor: preset.hex },
                              active && { borderColor: colors.text, borderWidth: 2 },
                            ]}
                        />
                    );
                  })}
                  <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('settings.accentCustom')}
                      onPress={() => setSheet('accent')}
                      style={[styles.swatch, styles.swatchCustom, { borderColor: colors.border }]}
                  >
                    <Ionicons name="add" size={16} color={colors.mutedText} />
                  </Pressable>
                </View>
              </View>

              <ListRow
                  leading={<IconTile icon="globe-outline" />}
                  title={t('settings.languageTitle')}
                  trailing={<RowValue>{languageLabel}</RowValue>}
                  onPress={() => setSheet('language')}
              />

              <ListRow
                  leading={<IconTile icon="image-outline" />}
                  title={t('settings.backgroundRow')}
                  trailing={<RowValue>{backgroundImageUri ? t('settings.backgroundCustom') : t('settings.backgroundNone')}</RowValue>}
                  onPress={() => setSheet('background')}
              />

              <View style={styles.inlineRow}>
                <IconTile icon="calendar-outline" />
                <Text style={[typography.body, styles.inlineTitle, { color: colors.text }]}>{t('settings.eventsWidget')}</Text>
                <Switch
                    value={eventsWidgetEnabled}
                    onValueChange={(next) => {
                      handleToggleEventsWidget(next).catch(() => undefined);
                    }}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#ffffff"
                />
              </View>

              <View style={styles.inlineRow}>
                <IconTile icon="podium-outline" />
                <Text style={[typography.body, styles.inlineTitle, { color: colors.text }]}>{t('settings.rankBadges')}</Text>
                <Switch
                    value={rankBadgesEnabled}
                    onValueChange={(next) => {
                      handleToggleRankBadges(next).catch(() => undefined);
                    }}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#ffffff"
                />
              </View>
            </ListGroup>
            <Text style={[typography.caption, { color: colors.mutedText }]}>{t('settings.eventsWidgetDescription')}</Text>
            <Text style={[typography.caption, { color: colors.mutedText }]}>{t('settings.rankBadgesDescription')}</Text>
          </View>

          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupNotifications')} />
            <ListGroup>
              <NotificationRow
                  icon="trending-up-outline"
                  title={t('settings.notifTtr')}
                  caption={ttrBlocker ?? t('settings.notifTtrDescription')}
                  value={notificationSettings.ttr}
                  blocked={Boolean(ttrBlocker)}
                  onChange={(next) => {
                    handleToggleNotification('ttr', next).catch(() => undefined);
                  }}
              />
              <NotificationRow
                  icon="alarm-outline"
                  title={t('settings.notifMatchReminder')}
                  caption={matchBlocker ?? t('settings.notifMatchReminderDescription')}
                  value={notificationSettings.matchReminder}
                  blocked={Boolean(matchBlocker)}
                  onChange={(next) => {
                    toggleMatchNotification('matchReminder', next).catch(() => undefined);
                  }}
              />
              <NotificationRow
                  icon="ribbon-outline"
                  title={t('settings.notifQttr')}
                  caption={needsPlayer ?? t('settings.notifQttrDescription')}
                  value={notificationSettings.qttr}
                  blocked={Boolean(needsPlayer)}
                  onChange={(next) => {
                    handleToggleNotification('qttr', next).catch(() => undefined);
                  }}
              />
              <NotificationRow
                  icon="swap-horizontal-outline"
                  title={t('settings.notifMatchMoved')}
                  caption={matchBlocker ?? t('settings.notifMatchMovedDescription')}
                  value={notificationSettings.matchMoved}
                  blocked={Boolean(matchBlocker)}
                  onChange={(next) => {
                    toggleMatchNotification('matchMoved', next).catch(() => undefined);
                  }}
              />
              <NotificationRow
                  icon="trophy-outline"
                  title={t('settings.notifMatchResult')}
                  caption={matchBlocker ?? t('settings.notifMatchResultDescription')}
                  value={notificationSettings.matchResult}
                  blocked={Boolean(matchBlocker)}
                  onChange={(next) => {
                    toggleMatchNotification('matchResult', next).catch(() => undefined);
                  }}
              />
              {showTeamRows ? (
                  <ListRow
                      leading={<IconTile icon="people-circle-outline" />}
                      title={t('settings.notifTeamsRow')}
                      trailing={
                        <RowValue>
                          {selectedTeamCount > 0
                              ? t('settings.notifTeamsCount', { count: selectedTeamCount })
                              : t('settings.notifTeamsNone')}
                        </RowValue>
                      }
                      onPress={() => setSheet('notificationTeams')}
                  />
              ) : null}
              {notificationSettings.matchReminder ? (
                  <ListRow
                      leading={<IconTile icon="time-outline" />}
                      title={t('settings.notifLeadRow')}
                      trailing={<RowValue>{reminderLeadLabel}</RowValue>}
                      onPress={() => setSheet('notificationLead')}
                  />
              ) : null}
              {isLiveFollowSupported && liveUpdatesAllowed !== null ? (
                  <ListRow
                      leading={<IconTile icon="radio-outline" />}
                      title={t('settings.liveUpdatesRow')}
                      subtitle={t('settings.liveUpdatesCaption')}
                      trailing={<RowValue>{liveUpdatesAllowed ? t('settings.liveUpdatesOn') : t('settings.liveUpdatesOff')}</RowValue>}
                      onPress={() => openPromotionSettings()}
                  />
              ) : null}
              {isLiveFollowSupported && nowBarMode !== 'none' ? (
                  <ListRow
                      leading={<IconTile icon="phone-portrait-outline" />}
                      title={t('settings.nowBarRow')}
                      subtitle={t('settings.nowBarCaption')}
                      trailing={<RowValue>{t(`settings.nowBar_${nowBarMode}`)}</RowValue>}
                      onPress={() => {
                        if (nowBarMode !== 'automation') {
                          openDeveloperOptions();

                          return;
                        }

                        // Ohne Entwickleroptionen läuft die Now Bar über Samsungs Gemini Weg. Kurz sagen, wie es ohne geht.
                        appAlert(t('settings.nowBarRow'), t('settings.nowBarGeminiHint'), [
                          { text: t('liveFollow.promotionLater'), style: 'cancel' },
                          { text: t('liveFollow.promotionOpen'), onPress: () => openDeveloperOptions() },
                        ]);
                      }}
                  />
              ) : null}
              {isLiveFollowSupported ? (
                  <ListRow
                      leading={<IconTile icon="battery-half-outline" />}
                      title={t('settings.batteryRow')}
                      subtitle={t('settings.batteryCaption')}
                      onPress={() => {
                        Linking.openSettings().catch(() => undefined);
                      }}
                  />
              ) : null}
            </ListGroup>
          </View>

          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupSystem')} />
            <ListGroup>
              <ListRow
                  leading={<IconTile icon="server-outline" />}
                  title={t('settings.server')}
                  trailing={
                    <StatusValue
                        label={checking ? t('settings.checkingStatus') : healthOk ? t('settings.online') : healthOk === false ? t('settings.offline') : '–'}
                        tone={checking || healthOk === null ? 'neutral' : healthOk ? 'ok' : 'off'}
                    />
                  }
                  onPress={() => setSheet('backend')}
              />
            </ListGroup>
          </View>

          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupAbout')} />
            <ListGroup>
              <ListRow
                  leading={<IconTile icon="document-text-outline" />}
                  title={t('settings.legalRow')}
                  onPress={() => router.push('/legal' as Href)}
              />
              <ListRow
                  leading={<IconTile icon="sparkles-outline" />}
                  title={t('changelog.title')}
                  onPress={() => router.push('/changelog' as Href)}
              />
              <ListRow
                  leading={<IconTile icon="information-circle-outline" />}
                  title={t('settings.versionLabel')}
                  trailing={<RowValue>{version}</RowValue>}
                  chevron={false}
                  onPress={handleVersionTap}
              />
            </ListGroup>
          </View>

          {debugMode ? (
          <View style={styles.group}>
            <SectionHeader variant="label" title={t('settings.groupDebug')} />
            <ListGroup>
              <ListRow
                  leading={<IconTile icon="speedometer-outline" />}
                  title={t('settings.debugRemaining')}
                  trailing={<RowValue>{quota ? String(quota.remaining) : t('settings.debugUnknown')}</RowValue>}
              />
              <ListRow
                  leading={<IconTile icon="bug-outline" />}
                  title={t('settings.debugInfo')}
                  onPress={() => setSheet('debug')}
              />
              <ListRow
                  leading={<IconTile icon="eye-off-outline" />}
                  title={t('settings.debugHide')}
                  onPress={() => setDebugMode(false)}
              />
            </ListGroup>
          </View>
          ) : null}

          {isAuthenticated ? (
              <Pressable
                  accessibilityRole="button"
                  disabled={authLoading === 'logout'}
                  onPress={() => {
                    handleLogout().catch(() => undefined);
                  }}
                  style={({ pressed }) => [
                    styles.logoutButton,
                    { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed || authLoading === 'logout' ? 0.6 : 1 },
                  ]}
              >
                <Text style={[typography.bodyStrong, { color: colors.negative }]}>{t('settings.logout')}</Text>
              </Pressable>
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

        <BottomSheet visible={sheet === 'language'} title={t('settings.languageTitle')} onClose={closeSheet}>
          <ListGroup>
            {languageOptions.map((option) => (
                <ListRow
                    key={option.value}
                    title={t(option.labelKey)}
                    chevron={false}
                    trailing={language === option.value ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : undefined}
                    onPress={() => {
                      setLanguage(option.value).catch(() => undefined);
                      closeSheet();
                    }}
                />
            ))}
          </ListGroup>
        </BottomSheet>

        <BottomSheet visible={sheet === 'notificationLead'} title={t('settings.notifLeadRow')} onClose={closeSheet}>
          <ListGroup>
            {REMINDER_LEAD_OPTIONS.map((option) => (
                <ListRow
                    key={option.value}
                    title={t(option.labelKey)}
                    chevron={false}
                    trailing={
                      notificationSettings.reminderLeads.includes(option.value) ? (
                          <Ionicons name="checkmark" size={20} color={colors.primary} />
                      ) : undefined
                    }
                    // Mehrfachauswahl: das Sheet bleibt offen.
                    onPress={() => {
                      handleToggleReminderLead(option.value).catch(() => undefined);
                    }}
                />
            ))}
          </ListGroup>
          <Text style={[typography.caption, styles.leadHint, { color: colors.mutedText }]}>{t('settings.notifLeadHint')}</Text>
        </BottomSheet>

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
