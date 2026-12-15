'use no memo';

import { formatAsOf, formatDelta, type WidgetEnv } from './env';
import { getMeProblem, getProfileClick, MeMessage } from './meCommon';
import { describeRight } from './combo/right';
import { render3x2, render4x1, render4x2, render4x3 } from './combo/variants';
import { getWidgetLayout, type WidgetLayout } from './ui/layout';
import { Label, LiveTag } from './ui/parts';
import { PAD_H, PAD_H_ONE_ROW, getSurface } from './ui/theme';

// The "Combo" widget after the board "Combo": your TTR and the next match on an accent surface. If the match
// is followed, the match half shows the live score. Pure function of the data (no hook, hence "use no memo").
// The size variants live in `./combo/`.

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = '4x1' | '3x2' | '4x2' | '4x3';

// Sizes that are not drawn fall back to the next smaller one: narrow and medium to the stacked 3x2
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return '4x1';
  if (w !== 'wide') return '3x2';

  return rows === 2 ? '4x2' : '4x3';
}

export function ComboWidget({ env, dark, width, height }: Props) {
  const { snapshot, t } = env;
  const s = getSurface('tint', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const profile = getProfileClick(snapshot);
  const problem = getMeProblem(env);

  if (problem) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.yourTtr')} text={problem.text} hint={problem.hint} click={profile} />;
  }

  const variant = pickVariant(layout);
  const asOf = formatAsOf(env, snapshot.meAt);
  // Without myTischtennis or with an expired connection there is no change and no history
  const note = snapshot.needsLogin ? t('widget.needsLogin') : snapshot.source === 'public' ? t('widget.publicOnly') : null;
  const delta = note ? null : formatDelta(snapshot.delta30);
  const right = describeRight(env);

  const padX = variant === '4x1' ? PAD_H_ONE_ROW : PAD_H;

  const context = {
    s,
    t,
    snapshot,
    profile,
    right,
    board: right.score !== undefined,
    height,
    ttr: String(snapshot.ttr),
    delta,
    pillText: delta ? t('widget.days30Pill', { delta }) : null,
    // The row below the value: the hint, otherwise "As of 14:20"
    meta: note ?? asOf ?? ' ',
    note,
    asOf,
    series: note ? [] : snapshot.series,
    innerWidth: Math.max(0, width - padX * 2),
    // The match part on the right: message, scoreboard (followed or finished) or the planned match
    boardHead: right.finished ? <Label s={s} text={right.outcome} /> : <LiveTag s={s} text={t('widget.liveShort')} />,
  };

  if (variant === '4x1') return render4x1(context);
  if (variant === '3x2') return render3x2(context);
  if (variant === '4x2') return render4x2(context);

  return render4x3(context);
}
