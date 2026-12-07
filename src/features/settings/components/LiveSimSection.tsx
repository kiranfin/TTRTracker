import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { appAlert } from '@/src/components/AppDialog';

import { Button } from '@/src/components/Button';
import { Chip } from '@/src/components/Chip';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { SectionHeader } from '@/src/components/SectionHeader';
import { MAX_FOLLOWS } from '@/src/features/live-follow/storage';
import {
  getSimScore,
  readSimFault,
  readSimulation,
  type SimFault,
  type SimFaultKind,
  type SimOutcome,
  type Simulation,
} from '@/src/features/live-follow/simulator';
import { startSimulation, stopSimulation, toggleSimFault } from '@/src/features/live-follow/simulatorControl';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typography } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';
import { styles } from '../styles';

// "Live testen" im Debug Sheet: ein erfundenes Spiel durchspielen, ohne Netz. Benachrichtigung, Now Bar und Widget
// laufen über denselben Weg wie beim echten Verfolgen.

type Props = {
  t: SettingsController['t'];
  language: string;
  visible: boolean;
};

type Tempo = 'fast' | 'real';
type Begin = 'now' | 'later';

const GAME_MS: Record<Tempo, number> = { fast: 10 * 1000, real: 60 * 1000 };
const LATER_MS = 2 * 60 * 1000;
const FAULTS: { kind: SimFaultKind; labelKey: 'settings.debugSimStale' | 'settings.debugSimPause' | 'settings.debugSimOffline' }[] = [
  { kind: 'stale', labelKey: 'settings.debugSimStale' },
  { kind: 'pause', labelKey: 'settings.debugSimPause' },
  { kind: 'offline', labelKey: 'settings.debugSimOffline' },
];

export function LiveSimSection({ t, language, visible }: Props) {
  const { colors } = useTheme();
  const [tempo, setTempo] = useState<Tempo>('fast');
  const [outcome, setOutcome] = useState<SimOutcome>('win');
  const [begin, setBegin] = useState<Begin>('now');
  const [sim, setSim] = useState<Simulation | null>(null);
  const [fault, setFault] = useState<SimFault | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<'start' | 'stop' | null>(null);

  const locale = language === 'en' ? 'en-GB' : 'de-DE';
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const load = useCallback(async () => {
    const [nextSim, nextFault] = await Promise.all([readSimulation(), readSimFault()]);

    setSim(nextSim);
    setFault(nextFault);
    setNow(Date.now());
  }, []);

  // Solange das Sheet offen ist, jede Sekunde nachsehen (der Stand ergibt sich aus der Uhrzeit)
  useEffect(() => {
    if (!visible) return undefined;

    load().catch(() => undefined);

    const timer = setInterval(() => {
      load().catch(() => undefined);
    }, 1000);

    return () => clearInterval(timer);
  }, [visible, load]);

  const score = sim ? getSimScore(sim, now).data : null;
  const finished = Boolean(score?.is_completed);
  // Eine beendete Simulation braucht keine Störung mehr
  const active = Boolean(sim) && !finished;
  const activeFault = fault && fault.until > now ? fault : null;

  function statusText() {
    if (!sim || !score) return t('settings.debugSimStatusIdle');

    if (now < sim.startAt) return t('settings.debugSimStatusWaiting', { time: clock(sim.startAt) });

    const pair = `${score.matches_home ?? 0}:${score.matches_guest ?? 0}`;

    if (finished) return t('settings.debugSimStatusDone', { score: pair });

    const played = score.games.filter((game) => game.winner !== null).length;

    return t('settings.debugSimStatusRunning', { score: pair, n: Math.min(played + 1, sim.total), total: sim.total, max: MAX_FOLLOWS });
  }

  async function handleStart() {
    setBusy('start');

    try {
      const { result } = await startSimulation({ gameMs: GAME_MS[tempo], outcome, delayMs: begin === 'later' ? LATER_MS : 0 });

      if (result === 'permission') appAlert(t('settings.notifDebugNoPermission'));
      else if (result === 'unsupported') appAlert(t('liveFollow.unsupported'));
      else if (result !== 'started') appAlert(t('liveFollow.startFailed'));
    } catch {
      appAlert(t('liveFollow.startFailed'));
    } finally {
      await load().catch(() => undefined);
      setBusy(null);
    }
  }

  async function handleStop() {
    setBusy('stop');

    try {
      await stopSimulation();
    } finally {
      await load().catch(() => undefined);
      setBusy(null);
    }
  }

  async function handleFault(kind: SimFaultKind) {
    await toggleSimFault(kind).catch(() => undefined);
    await load().catch(() => undefined);
  }

  return (
    <>
      <SectionHeader variant="label" title={t('settings.debugSimTitle')} />
      <Text style={[styles.backendText, { color: colors.mutedText }]}>{t('settings.debugSimHint')}</Text>

      <Text style={[typography.metaStrong, { color: colors.mutedText }]}>{t('settings.debugSimTempo')}</Text>
      <SegmentedTabs
        compact
        value={tempo}
        onChange={setTempo}
        options={[
          { value: 'fast', label: t('settings.debugSimFast') },
          { value: 'real', label: t('settings.debugSimReal') },
        ]}
      />

      <Text style={[typography.metaStrong, { color: colors.mutedText }]}>{t('settings.debugSimOutcome')}</Text>
      <SegmentedTabs
        compact
        value={outcome}
        onChange={setOutcome}
        options={[
          { value: 'win', label: t('settings.debugSimWin') },
          { value: 'loss', label: t('settings.debugSimLoss') },
          { value: 'draw', label: t('settings.debugSimDraw') },
          { value: 'random', label: t('settings.debugSimRandom') },
        ]}
      />

      <Text style={[typography.metaStrong, { color: colors.mutedText }]}>{t('settings.debugSimBegin')}</Text>
      <SegmentedTabs
        compact
        value={begin}
        onChange={setBegin}
        options={[
          { value: 'now', label: t('settings.debugSimNow') },
          { value: 'later', label: t('settings.debugSimIn2') },
        ]}
      />

      <Text style={[typography.metaStrong, { color: colors.mutedText }]}>{t('settings.debugSimFault')}</Text>
      <View style={styles.twoGrid}>
        {FAULTS.map((entry) => (
          <View key={entry.kind} style={{ opacity: active ? 1 : 0.4 }} pointerEvents={active ? 'auto' : 'none'}>
            <Chip
              label={t(entry.labelKey)}
              active={activeFault?.kind === entry.kind}
              onPress={() => {
                handleFault(entry.kind).catch(() => undefined);
              }}
            />
          </View>
        ))}
      </View>
      {activeFault ? (
        <Text style={[typography.meta, { color: colors.mutedText }]}>{t('settings.debugSimFaultUntil', { time: clock(activeFault.until) })}</Text>
      ) : null}

      <Button icon="play-outline" loading={busy === 'start'} disabled={busy !== null} onPress={() => void handleStart()}>
        {t('settings.debugSimStart')}
      </Button>
      <Button
        variant="outline"
        icon="stop-outline"
        loading={busy === 'stop'}
        disabled={busy !== null || !sim}
        onPress={() => void handleStop()}
      >
        {t('settings.debugSimStop')}
      </Button>

      <Text style={[typography.meta, { color: colors.text, ...font('600') }]}>{statusText()}</Text>
    </>
  );
}
