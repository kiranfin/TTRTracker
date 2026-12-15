'use no memo';

import { formatAsOf, formatClockTime, formatDelta, formatWhenShort, getDateParts, getNextMatchView, type WidgetEnv } from './env';
import { getMeProblem, getProfileClick, MeMessage } from './meCommon';
import { DESIGN_HEIGHT, estimateTextWidth, getWidgetLayout, type WidgetLayout } from './ui/layout';
import {
  appLink,
  BigNumber,
  Box,
  Button,
  Col,
  Divider,
  Frame,
  Grow,
  Label,
  LiveTag,
  Meta,
  Pill,
  Row,
  Segments,
  Spark,
  StatColumn,
  Title,
  VerticalRule,
  type WidgetClick,
} from './ui/parts';
import { FONT, PAD_H, PAD_H_ONE_ROW, getSurface } from './ui/theme';

// Das Widget "Kombi" nach dem Board "Combo": dein TTR und das nächste Spiel auf einer Akzentfläche. Wird das Spiel
// verfolgt, zeigt die Spielhälfte den Live Stand. Reine Funktion der Daten (kein Hook, deshalb "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = '4x1' | '3x2' | '4x2' | '4x3';

// Nicht gezeichnete Größen fallen auf die nächstkleinere zurück: schmal und mittel auf die übereinander gestellte 3x2
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return '4x1';
  if (w !== 'wide') return '3x2';

  return rows === 2 ? '4x2' : '4x3';
}

// Was die Spielhälfte zeigt
type Right = {
  // Tipp auf die Spielhälfte
  click: WidgetClick;
  // Kein Spiel zu zeigen: Meldung statt Spiel
  message: boolean;
  // Der Live Stand (verfolgt) oder Endstand
  score?: string;
  finished: boolean;
  games: ('won' | 'lost' | 'open')[];
  // "gegen SV Musterstadt" oder die Meldung
  title: string;
  // "Sa 06.12. · 18:30"
  dateLine: string;
  // "Sa 18:30"
  when: string;
  // "Heim · Platz 3 gegen 5"
  detail: string;
  // "Heim", leer wenn unklar
  tag: string;
  followUri: string | null;
  canFollow: boolean;
  outcome: string;
  stamp: string;
};

function describeRight(env: WidgetEnv): Right {
  const { snapshot, t } = env;
  const view = getNextMatchView(env, { withTest: false });

  if (view.kind !== 'live' && view.kind !== 'scheduled') {
    const title = view.kind === 'noClub' ? t('widget.noClub') : view.kind === 'none' ? t('widget.noMatch') : t('widget.notLoaded');

    return {
      click: view.kind === 'noClub' ? appLink(snapshot.scheme, 'search') : 'app',
      message: true,
      finished: false,
      games: [],
      title,
      dateLine: '',
      when: '',
      detail: '',
      tag: '',
      followUri: null,
      canFollow: false,
      outcome: '',
      stamp: '',
    };
  }

  const { match, startMs, score, scoreAt, finished, canFollow } = view;
  const opponent = match.isHome === true ? match.away : match.isHome === false ? match.home : null;
  const tag = match.isHome === undefined ? '' : match.isHome ? t('widget.home') : t('widget.away');
  const time = match.time ?? '';
  const parts = startMs === null ? null : getDateParts(env, startMs);
  // Die Plätze aus Sicht der eigenen Mannschaft: eigene zuerst
  const ownRank = match.isHome === false ? match.awayRank : match.homeRank;
  const otherRank = match.isHome === false ? match.homeRank : match.awayRank;
  const ranks = ownRank && otherRank ? t('widget.rankVs', { own: ownRank, other: otherRank }) : '';
  const matchUri = match.meetingId ? appLink(snapshot.scheme, `match/${encodeURIComponent(match.meetingId)}`) : null;
  const clock = scoreAt ? formatClockTime(scoreAt) : '';

  const outcome =
    match.outcome === 'win'
      ? t('widget.finishedWin')
      : match.outcome === 'loss'
        ? t('widget.finishedLoss')
        : match.outcome === 'draw'
          ? t('widget.finishedDraw')
          : t('widget.finished');

  return {
    click: matchUri ?? 'app',
    message: false,
    score,
    finished,
    games: match.games ?? [],
    title: opponent ? t('widget.vs', { team: opponent }) : t('widget.versus', { home: match.home, away: match.away }),
    dateLine: [parts?.label, time].filter(Boolean).join(' · '),
    when: formatWhenShort(env, startMs, time),
    detail: [tag, ranks].filter(Boolean).join(' · '),
    tag,
    followUri: matchUri ? `${matchUri.uri}?follow=1` : null,
    canFollow,
    outcome,
    stamp: finished ? t('widget.finalAt', { time: clock }) : (formatAsOf(env, scoreAt) ?? ''),
  };
}

export function ComboWidget({ env, dark, width, height }: Props) {
  const { snapshot, t } = env;
  const s = getSurface('board', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const profile = getProfileClick(snapshot);
  const problem = getMeProblem(env);

  if (problem) {
    return <MeMessage s={s} layout={layout} height={height} label={t('widget.yourTtr')} text={problem.text} hint={problem.hint} click={profile} />;
  }

  const variant = pickVariant(layout);
  const ttr = String(snapshot.ttr);
  const asOf = formatAsOf(env, snapshot.meAt);
  // Ohne myTischtennis oder bei abgelaufener Verbindung gibt es keine Änderung und keinen Verlauf
  const note = snapshot.needsLogin ? t('widget.needsLogin') : snapshot.source === 'public' ? t('widget.publicOnly') : null;
  const delta = note ? null : formatDelta(snapshot.delta30);
  const pillText = delta ? t('widget.days30Pill', { delta }) : null;
  const series = note ? [] : snapshot.series;
  const right = describeRight(env);
  const board = right.score !== undefined;

  // Die Zeile unter dem Wert: der Hinweis, sonst "Stand 14:20"
  const meta = note ?? asOf ?? ' ';
  const padX = variant === '4x1' ? PAD_H_ONE_ROW : PAD_H;
  const innerWidth = Math.max(0, width - padX * 2);

  // Der Spielteil rechts: Meldung, Anzeigetafel (verfolgt oder beendet) oder das geplante Spiel
  const liveHead = <LiveTag s={s} text={t('widget.liveShort')} />;
  const boardHead = right.finished ? <Label s={s} text={right.outcome} /> : liveHead;

  if (variant === '4x1') {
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

  if (variant === '3x2') {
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

  if (variant === '4x2') {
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

  // 4x3 (und 4x4 mit Rand): dein TTR oben mit Verlauf und Kennzahlen, das Spiel unten
  const sparkWidth = Math.round(Math.min(130, innerWidth * 0.4));
  const stats = [
    { label: t('widget.qttr'), value: snapshot.qttr !== undefined ? String(snapshot.qttr) : '–' },
    { label: t('widget.best'), value: snapshot.maxTtr !== undefined ? String(snapshot.maxTtr) : '–' },
    { label: t('widget.winRate'), value: snapshot.winRate !== undefined ? `${snapshot.winRate} %` : '–' },
  ];
  const hasStats = snapshot.qttr !== undefined || snapshot.maxTtr !== undefined || snapshot.winRate !== undefined;
  const headLabel = asOf ? t('widget.yourTtrAsOf', { asOf }) : t('widget.yourTtr');
  // Platz für die Verlaufslinie neben den drei Zeilen links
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
