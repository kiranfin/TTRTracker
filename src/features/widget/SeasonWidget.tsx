'use no memo';

import { formatAsOf, formatDelta, type WidgetEnv } from './env';
import { getMeProblem, getProfileClick, MeMessage } from './meCommon';
import type { WidgetSeason } from './snapshot';
import { DESIGN_HEIGHT, getWidgetLayout, type WidgetLayout } from './ui/layout';
import { BigNumber, Col, Divider, Frame, Grow, Label, Meta, Pill, ResultDots, Row, StatColumn } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// The "Season balance" widget after the board "Season": the singles of the current season from the TTR history, on the accent surface.
// Pure function of the data (no hook, hence "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = '2x1' | '2x2' | '3x2' | '4x1' | '4x2';

// Sizes that are not drawn (3x1, taller than two rows) fall back to the next smaller one
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return w === 'narrow' ? '2x1' : '4x1';
  if (w === 'narrow') return '2x2';

  return w === 'mid' ? '3x2' : '4x2';
}

// The streak, only from three: "4 wins in a row"
const MIN_STREAK = 3;

function getStreakText(env: WidgetEnv, season: WidgetSeason) {
  const streak = season.streak;

  if (!streak || streak.count < MIN_STREAK) return null;

  return env.t(streak.kind === 'w' ? 'widget.streakWins' : 'widget.streakLosses', { n: streak.count });
}

export function SeasonWidget({ env, dark, width, height }: Props) {
  const { snapshot, t } = env;
  const s: Surface = getSurface('tint', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const click = getProfileClick(snapshot);
  const problem = getMeProblem(env);

  if (problem) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.seasonBalance')} text={problem.text} hint={problem.hint} click={click} />;
  }

  const season = snapshot.season;
  const asOf = formatAsOf(env, snapshot.meAt) ?? ' ';

  // Without the history from myTischtennis there are no matches of the season
  if (!season) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.seasonBalance')} text={t('widget.seasonNeedsMytt')} hint={asOf} click={click} />;
  }

  // No single in this season yet
  if (season.wins + season.losses === 0) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.seasonBalance')} text={t('widget.noSeasonGames')} hint={asOf} click={click} />;
  }

  const variant = pickVariant(layout);
  const total = season.wins + season.losses;
  const record = `${season.wins}:${season.losses}`;
  const percent = Math.round((season.wins / total) * 100);
  const streakText = getStreakText(env, season);
  const sinceStart = formatDelta(season.delta);
  const dots = <ResultDots s={s} results={season.last} />;

  if (variant === '2x1') {
    return (
      <Frame surface={s} oneRow justify="space-between" click={click}>
        <Label s={s} text={t('widget.season')} />
        <Row gap={6}>
          <BigNumber s={s} text={record} size={FONT.num3} />
          <Meta s={s} text={`${percent} %`} />
        </Row>
      </Frame>
    );
  }

  if (variant === '4x1') {
    return (
      <Frame surface={s} oneRow dir="row" align="center" gap={14} click={click}>
        <Col>
          <Label s={s} text={t('widget.season')} />
          <BigNumber s={s} text={record} size={FONT.num3} />
        </Col>
        <Grow>
          <Col gap={6}>
            {dots}
            <Meta s={s} text={t('widget.lastTen')} />
          </Col>
        </Grow>
      </Frame>
    );
  }

  if (variant === '2x2') {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Label s={s} text={t('widget.seasonBalance')} />
        <Col gap={2}>
          <BigNumber s={s} text={record} size={FONT.num1} />
          <Meta s={s} text={t('widget.percentWon', { pct: percent })} />
        </Col>
        {streakText ? <Pill s={s} text={streakText} /> : <Meta s={s} text={asOf} />}
      </Frame>
    );
  }

  if (variant === '3x2') {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Label s={s} text={t('widget.seasonBalance')} />
        <Row align="flex-end" gap={14}>
          <BigNumber s={s} text={record} size={FONT.num1} />
          <StatColumn s={s} value={`${percent} %`} label={t('widget.winRate')} />
        </Row>
        {dots}
      </Frame>
    );
  }

  // 4x2: the full form with rate, change since the start of the season, the last singles and the streak
  return (
    <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Row width="match_parent" gap={8}>
        <Grow>
          <Label s={s} text={t('widget.seasonBalanceSingles')} />
        </Grow>
        <Meta s={s} text={season.label} />
      </Row>
      <Row align="flex-end" gap={20}>
        <BigNumber s={s} text={record} size={FONT.num1} />
        <StatColumn s={s} value={`${percent} %`} label={t('widget.winRate')} />
        {sinceStart ? <StatColumn s={s} value={sinceStart} label={t('widget.sinceSeasonStart')} /> : null}
      </Row>
      <Divider s={s} />
      <Row width="match_parent" gap={8}>
        <Grow>{dots}</Grow>
        {streakText ? <Pill s={s} text={streakText} /> : null}
      </Row>
    </Frame>
  );
}
