'use no memo';

import type { ReactElement } from 'react';
import { formatAsOf, type WidgetEnv } from '../env';
import { type WidgetSnapshot } from '../snapshot';
import { DESIGN_HEIGHT, estimateTextWidth } from '../ui/layout';
import { BigNumber, Box, Button, Col, Divider, Frame, Grow, Label, LiveTag, Meta, Pill, Row, Segments, Spark, StatColumn, Title, VerticalRule, type WidgetClick } from '../ui/parts';
import { FONT, type Surface } from '../ui/theme';
import type { Right } from './right';

export type ComboContext = {
  s: Surface;
  t: WidgetEnv['t'];
  snapshot: WidgetSnapshot;
  profile: WidgetClick;
  right: Right;
  /** The match half shows a score (followed or finished). */
  board: boolean;
  height: number;
  ttr: string;
  delta: string | null;
  pillText: string | null;
  meta: string;
  note: string | null;
  asOf: ReturnType<typeof formatAsOf>;
  series: WidgetSnapshot['series'];
  innerWidth: number;
  boardHead: ReactElement;
};

/** One row: value, change and the match as two lines. */
export function render4x1(ctx: ComboContext) {
  const { s, t, profile, right, board, ttr, delta } = ctx;

  const delta4 = delta ? <Pill s={s} text={delta} /> : null;

  return (
    <Frame surface={s} oneRow dir="row" align="center" gap={12} click={profile}>
      <Col>
        <Label s={s} text={t('widget.ttr')} />
        <BigNumber s={s} text={ttr} size={FONT.num3} />
      </Col>
      {delta4}
      <VerticalRule s={s} />
      <Grow height="match_parent" justify="center" click={right.click}>
        {board ? (
          <Col>
            {right.finished ? <Label s={s} text={`${right.outcome} · ${right.score}`} /> : <LiveTag s={s} text={`${t('widget.liveShort')} · ${right.score}`} />}
            <Title s={s} text={right.title} />
          </Col>
        ) : (
          <Col>
            {right.message ? <Label s={s} text={t('widget.nextMatch')} /> : <Label s={s} text={[right.when, right.tag].filter(Boolean).join(' · ')} />}
            <Title s={s} text={right.title} />
          </Col>
        )}
      </Grow>
    </Frame>
  );
}

/** Stacked: value on top, the match below. */
export function render3x2(ctx: ComboContext) {
  const { s, t, profile, right, board, height, ttr, delta } = ctx;

  return (
    <Frame surface={s} justify="space-between" click={profile} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Row width="match_parent" gap={8}>
        <Grow>
          <Label s={s} text={t('widget.yourTtr')} />
        </Grow>
        {delta ? <Pill s={s} text={delta} /> : null}
      </Row>
      <BigNumber s={s} text={ttr} size={FONT.num2} />
      <Divider s={s} />
      <Col width="match_parent" click={right.click}>
        {board ? (
          <>
            {right.finished ? <Label s={s} text={`${right.outcome} · ${right.score}`} /> : <LiveTag s={s} text={`${t('widget.liveShort')} · ${right.score}`} />}
            <Title s={s} text={right.title} />
          </>
        ) : right.message ? (
          <>
            <Label s={s} text={t('widget.nextMatch')} />
            <Title s={s} text={right.title} />
          </>
        ) : (
          <>
            <Meta s={s} text={[right.dateLine, right.tag].filter(Boolean).join(' · ')} />
            <Title s={s} text={right.title} />
          </>
        )}
      </Col>
    </Frame>
  );
}

/** Two columns: value left, match right. */
export function render4x2(ctx: ComboContext) {
  const { s, t, profile, right, board, height, ttr, pillText, meta, note, boardHead } = ctx;

  return (
    <Frame surface={s} dir="row" gap={14} click={profile} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Box flex={1} height="match_parent" justify="space-between">
        <Label s={s} text={t('widget.yourTtr')} />
        <Col gap={6}>
          <BigNumber s={s} text={ttr} size={FONT.num2} />
          {pillText ? <Pill s={s} text={pillText} /> : null}
        </Col>
        <Meta s={s} text={meta} lines={note ? 2 : 1} />
      </Box>
      <VerticalRule s={s} />
      <Box flex={1} height="match_parent" justify="space-between" click={right.click}>
        {board ? (
          <>
            {boardHead}
            <Col gap={2}>
              <BigNumber s={s} text={right.score ?? ''} size={FONT.num2} />
              <Meta s={s} text={right.title} />
            </Col>
            {right.games.length > 0 && !right.finished ? <Segments s={s} states={right.games} /> : <Meta s={s} text={right.stamp} />}
          </>
        ) : right.message ? (
          <>
            <Label s={s} text={t('widget.nextMatch')} />
            <Title s={s} text={right.title} lines={2} />
            <Meta s={s} text=" " />
          </>
        ) : (
          <>
            <Label s={s} text={t('widget.nextMatch')} />
            <Col gap={2}>
              <Title s={s} text={right.title} lines={2} />
              <Meta s={s} text={right.dateLine} />
            </Col>
            <Meta s={s} text={right.detail || ' '} />
          </>
        )}
      </Box>
    </Frame>
  );
}

/** Value with history and key figures on top, the match below (also used for 4x4). */
export function render4x3(ctx: ComboContext) {
  const { s, t, snapshot, profile, right, board, height, ttr, pillText, note, asOf, series, innerWidth } = ctx;

  const sparkWidth = Math.round(Math.min(130, innerWidth * 0.4));
  const stats = [
    { label: t('widget.qttr'), value: snapshot.qttr !== undefined ? String(snapshot.qttr) : '–' },
    { label: t('widget.best'), value: snapshot.maxTtr !== undefined ? String(snapshot.maxTtr) : '–' },
    { label: t('widget.winRate'), value: snapshot.winRate !== undefined ? `${snapshot.winRate} %` : '–' },
  ];
  const hasStats = snapshot.qttr !== undefined || snapshot.maxTtr !== undefined || snapshot.winRate !== undefined;
  const headLabel = asOf ? t('widget.yourTtrAsOf', { asOf }) : t('widget.yourTtr');
  // Room for the history line next to the three rows on the left
  const showSpark = series.length >= 2 && sparkWidth >= 40 && estimateTextWidth(ttr, FONT.num2, true) + sparkWidth + 8 < innerWidth;

  return (
    <Frame surface={s} justify="space-between" click={profile} height={height} designHeight={DESIGN_HEIGHT[3]}>
      <Col gap={10} width="match_parent">
        <Row width="match_parent" align="flex-start" gap={8}>
          <Grow>
            <Col gap={6}>
              <Label s={s} text={headLabel} />
              <BigNumber s={s} text={ttr} size={FONT.num2} />
              {pillText ? <Pill s={s} text={pillText} /> : note ? <Meta s={s} text={note} lines={2} /> : null}
            </Col>
          </Grow>
          {showSpark ? (
            <Box style={{ marginTop: 18 }}>
              <Spark s={s} values={series} width={sparkWidth} height={52} />
            </Box>
          ) : null}
        </Row>
        {hasStats ? (
          <Row width="match_parent" justify="space-between" align="flex-start">
            {stats.map((stat) => (
              <StatColumn key={stat.label} s={s} value={stat.value} label={stat.label} />
            ))}
          </Row>
        ) : null}
      </Col>
      <Col gap={10} width="match_parent">
        <Divider s={s} />
        <Row width="match_parent" gap={8} click={right.click}>
          <Grow>
            <Col>
              {board ? (
                <>
                  {right.finished ? <Label s={s} text={`${right.outcome} · ${right.score}`} /> : <LiveTag s={s} text={`${t('widget.liveShort')} · ${right.score}`} />}
                  <Title s={s} text={right.title} />
                </>
              ) : right.message ? (
                <>
                  <Label s={s} text={t('widget.nextMatch')} />
                  <Title s={s} text={right.title} />
                </>
              ) : (
                <>
                  <Label s={s} text={t('widget.nextMatchAt', { when: right.when })} />
                  <Title s={s} text={right.title} />
                </>
              )}
            </Col>
          </Grow>
          {right.canFollow && right.followUri ? <Button s={s} text={t('liveFollow.start')} uri={right.followUri} /> : null}
        </Row>
      </Col>
    </Frame>
  );
}
