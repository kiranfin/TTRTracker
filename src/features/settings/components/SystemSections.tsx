import { router, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { useRef } from 'react';
import { View } from 'react-native';
import { useDebugStats } from '@/src/api/debugStats';
import { appAlert } from '@/src/components/AppDialog';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { setDebugMode, useDebugMode } from '@/src/debug/debugMode';
import { hapticSuccess } from '@/src/utils/haptics';
import type { SettingsSectionProps } from '../types';
import { sectionStyles } from './sectionStyles';
import { RowIcon, RowValue, StatusBadge } from './SettingsRows';

// Three quick taps within this time on the version row show or hide the debug section
const VERSION_TAP_WINDOW_MS = 1500;
const VERSION_TAPS = 3;

/** The backend status row. */
export function SystemSection({ settings, openSheet }: SettingsSectionProps) {
  const { t, healthOk, checking } = settings;

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupSystem')} />

      <ListGroup>
        <ListRow
          leading={<RowIcon icon="server-outline" />}
          title={t('settings.server')}
          trailing={
            checking || healthOk === null ? (
              <RowValue>{checking ? t('settings.checkingStatus') : '–'}</RowValue>
            ) : (
              <StatusBadge label={healthOk ? t('settings.online') : t('settings.offline')} tone={healthOk ? 'pos' : 'neg'} />
            )
          }
          onPress={() => openSheet('backend')}
        />
      </ListGroup>
    </View>
  );
}

/** Legal, what's new and the version. Tapping the version three times quickly toggles the debug section. */
export function AboutSection({ settings }: Pick<SettingsSectionProps, 'settings'>) {
  const { t } = settings;
  const debugMode = useDebugMode();
  const versionTaps = useRef<number[]>([]);
  const version = Constants.expoConfig?.version ?? '';

  function handleVersionTap() {
    const now = Date.now();

    versionTaps.current = [...versionTaps.current.filter((at) => now - at <= VERSION_TAP_WINDOW_MS), now];

    if (versionTaps.current.length < VERSION_TAPS) return;

    versionTaps.current = [];
    setDebugMode(!debugMode);
    hapticSuccess();
    appAlert(debugMode ? t('settings.debugHidden') : t('settings.debugShown'));
  }

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupAbout')} />

      <ListGroup>
        <ListRow leading={<RowIcon icon="sparkles-outline" />} title={t('changelog.title')} onPress={() => router.push('/changelog' as Href)} />
        <ListRow leading={<RowIcon icon="document-text-outline" />} title={t('settings.legalRow')} onPress={() => router.push('/legal' as Href)} />
        <ListRow
          leading={<RowIcon icon="information-circle-outline" />}
          title={t('settings.versionLabel')}
          trailing={<RowValue>{version}</RowValue>}
          chevron={false}
          onPress={handleVersionTap}
        />
      </ListGroup>
    </View>
  );
}

/** Quota and debug info, only visible after the version row was tapped three times. */
export function DebugSection({ settings, openSheet }: SettingsSectionProps) {
  const { t } = settings;
  const debugMode = useDebugMode();
  const { quota } = useDebugStats();

  if (!debugMode) return null;

  return (
    <View style={sectionStyles.section}>
      <SectionHeader title={t('settings.groupDebug')} />

      <ListGroup>
        <ListRow
          leading={<RowIcon icon="speedometer-outline" />}
          title={t('settings.debugRemaining')}
          trailing={<RowValue>{quota ? String(quota.remaining) : t('settings.debugUnknown')}</RowValue>}
        />
        <ListRow leading={<RowIcon icon="bug-outline" />} title={t('settings.debugInfo')} onPress={() => openSheet('debug')} />
        <ListRow leading={<RowIcon icon="eye-off-outline" />} title={t('settings.debugHide')} onPress={() => setDebugMode(false)} />
      </ListGroup>
    </View>
  );
}
