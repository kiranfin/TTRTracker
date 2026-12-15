'use no memo';

import { formatAsOf, formatDelta, type WidgetEnv } from './env';
import { getMeProblem, getProfileClick, getSettingsClick, MeMessage } from './meCommon';
import { localeFor } from '@/src/features/notifications/texts';
import { DESIGN_HEIGHT, getWidgetLayout, type WidgetLayout } from './ui/layout';
import { BigNumber, Col, Frame, Grow, Label, Meta, Pill, ProgressBar, Ring, Row } from './ui/parts';
import { FONT, getSurface } from './ui/theme';

// Das Widget "TTR Ziel" nach dem Board "Goal": das Ziel aus den Einstellungen, der Start ist der Wert zum Saisonbeginn.
// Akzentfläche. Reine Funktion der Daten (kein Hook, deshalb "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = '2x1' | '2x2' | '4x1' | '4x2';

// Nicht gezeichnete Größen fallen auf die nächstkleinere zurück (mittel und schmal auf den Ring)
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return w === 'narrow' ? '2x1' : '4x1';

  return w === 'wide' ? '4x2' : '2x2';
}

const MONTHS_MAX = 36;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "März" (oder "März 2028", wenn es ein anderes Jahr ist), wenn das Ziel bei der Änderung der letzten 30 Tage erreicht wird. */
function getPaceMonth(env: WidgetEnv, remaining: number, delta30: number | undefined) {
  if (delta30 === undefined || delta30 <= 0 || remaining <= 0) return null;

  const months = remaining / delta30;

  if (months > MONTHS_MAX) return null;

  const reached = new Date(env.now + months * 30 * DAY_MS);
  const sameYear = reached.getFullYear() === new Date(env.now).getFullYear();

  return reached.toLocaleDateString(localeFor(env.language), { month: 'long', year: sameYear ? undefined : 'numeric' });
}

export function GoalWidget({ env, dark, width, height }: Props) {
  const { snapshot, t, goal } = env;
  const s = getSurface('surface', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const profile = getProfileClick(snapshot);
  const settings = getSettingsClick(snapshot);
  const problem = getMeProblem(env);

  if (problem) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.ttrGoal')} text={problem.text} hint={problem.hint} click={profile} />;
  }

  // Kein Ziel: der Tipp öffnet die Einstellung
  if (goal === null) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.ttrGoal')} text={t('widget.goalNone')} hint={t('widget.goalNoneHint')} click={settings} />;
  }

  const ttr = snapshot.ttr ?? 0;
  const start = snapshot.season?.startTtr ?? ttr;
  const reached = ttr >= goal;
  const remaining = Math.max(0, goal - ttr);
  const span = goal - start;
  const fraction = reached ? 1 : span > 0 ? Math.min(1, Math.max(0, (ttr - start) / span)) : 0;
  // Erst beim Erreichen 100 Prozent, davor höchstens 99
  const percent = reached ? 100 : Math.min(99, Math.round(fraction * 100));
  const click = reached ? settings : profile;
  const variant = pickVariant(layout);
  const stale = snapshot.needsLogin || snapshot.source === 'public';
  const delta = stale ? undefined : snapshot.delta30;
  const pace = reached ? null : getPaceMonth(env, remaining, delta);
  const deltaText = formatDelta(delta);
  const asOf = formatAsOf(env, snapshot.meAt) ?? '';
  const ttrText = String(ttr);

  if (variant === '2x1') {
    return (
      <Frame surface={s} oneRow justify="space-between" click={click}>
        <Row width="match_parent" gap={8}>
          <Grow>
            <Label s={s} text={t('widget.goalShort', { goal })} />
          </Grow>
          <Meta s={s} text={`${percent} %`} />
        </Row>
        <BigNumber s={s} text={reached ? t('widget.goalReachedShort') : t('widget.goalRemaining', { n: remaining })} size={FONT.num4} />
        <ProgressBar s={s} fraction={fraction} />
      </Frame>
    );
  }

  if (variant === '4x1') {
    return (
      <Frame surface={s} oneRow justify="center" gap={8} click={click}>
        <Row width="match_parent" gap={8}>
          <Grow>
            <Label s={s} text={`${t('widget.ttrGoal')} · ${reached ? t('widget.goalReachedShort') : t('widget.goalRemaining', { n: remaining })}`} />
          </Grow>
          <BigNumber s={s} text={ttrText} size={FONT.num5} />
        </Row>
        <ProgressBar s={s} fraction={fraction} />
        <Row width="match_parent" justify="space-between">
          <Meta s={s} text={t('widget.goalStart', { ttr: start })} />
          <Meta s={s} text={String(goal)} />
        </Row>
      </Frame>
    );
  }

  if (variant === '2x2') {
    return (
      <Frame surface={s} justify="space-between" align="center" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Row width="match_parent">
          <Label s={s} text={t('widget.ttrGoalValue', { goal })} />
        </Row>
        <Ring s={s} fraction={fraction}>
          <BigNumber s={s} text={ttrText} size={FONT.num4} />
        </Ring>
        <Meta s={s} text={reached ? t('widget.goalReached') : t('widget.goalRemainingPoints', { n: remaining })} lines={reached ? 2 : 1} align="center" />
      </Frame>
    );
  }

  // 4x2: Ring, Werte und die Schätzung
  return (
    <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Row width="match_parent" gap={8}>
        <Grow>
          <Label s={s} text={t('widget.ttrGoal')} />
        </Grow>
        <Meta s={s} text={asOf} />
      </Row>
      <Row width="match_parent" gap={16}>
        <Ring s={s} fraction={fraction}>
          <BigNumber s={s} text={`${percent} %`} size={FONT.num5} />
        </Ring>
        <Grow>
          <Col gap={4}>
            <Row align="flex-end" gap={6}>
              <BigNumber s={s} text={ttrText} size={FONT.num2} />
              <Meta s={s} text={t('widget.goalOf', { goal })} />
            </Row>
            <Meta s={s} text={reached ? t('widget.goalReached') : t('widget.goalRemainingPoints', { n: remaining })} lines={reached ? 2 : 1} />
            {deltaText && !reached ? <Pill s={s} text={t('widget.goalDelta', { delta: deltaText })} /> : null}
          </Col>
        </Grow>
      </Row>
      <Meta s={s} text={pace ? t('widget.goalPace', { month: pace }) : ' '} />
    </Frame>
  );
}
