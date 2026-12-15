'use no memo';

import { formatAsOf, formatDelta, type WidgetEnv } from './env';
import type { WidgetRecentMatch, WidgetSnapshot } from './snapshot';
import { DESIGN_HEIGHT, estimateTextWidth, getWidgetLayout, type WidgetLayout } from './ui/layout';
import {
  appLink,
  BigNumber,
  Box,
  Col,
  Divider,
  Frame,
  Grow,
  Label,
  Meta,
  Pill,
  Row,
  Spark,
  StatColumn,
  Txt,
  type WidgetClick,
} from './ui/parts';
import { FONT, PAD_H, PAD_H_ONE_ROW, getSurface, type Surface } from './ui/theme';

// Das Widget "TTR" nach dem Board "TtrWidget" im Design Canvas: Akzentfläche, Zahl groß, je nach Größe mit Verlauf,
// Kennzahlen und den letzten Spielen. Reine Funktion der Daten (kein Hook, deshalb "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = '2x1' | '2x2' | '3x2' | '4x1' | '4x2' | '4x3' | '4x4';

// Welche gezeichnete Fassung zur Größe passt. Was nicht gezeichnet ist (3x1, 3x3, schmal und hoch), fällt auf die
// nächstkleinere zurück.
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return w === 'narrow' ? '2x1' : '4x1';
  if (w === 'narrow') return '2x2';
  if (w === 'mid') return '3x2';

  return rows === 2 ? '4x2' : rows === 3 ? '4x3' : '4x4';
}

function shortDate(value?: string) {
  const match = value?.match(/^\d{4}-(\d{2})-(\d{2})/);

  return match ? `${match[2]}.${match[1]}.` : '';
}

// Tipp auf die Fläche: das eigene Profil, ohne Spieler die Suche
function getClick(snapshot: WidgetSnapshot): WidgetClick {
  return snapshot.nuid ? appLink(snapshot.scheme, `player/${encodeURIComponent(snapshot.nuid)}`) : appLink(snapshot.scheme, 'search');
}

type MessageProps = { env: WidgetEnv; s: Surface; layout: WidgetLayout; height: number; text: string; hint: string; click: WidgetClick };

function Message({ env, s, layout, height, text, hint, click }: MessageProps) {
  if (layout.rows === 1) {
    return (
      <Frame surface={s} oneRow justify="center" click={click}>
        <Label s={s} text={env.t('widget.ttr')} />
        <Txt text={text} size={15} weight="700" color={s.text} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Label s={s} text={env.t('widget.ttr')} />
      <Txt text={text} size={15} weight="700" color={s.text} lines={3} />
      <Meta s={s} text={hint} lines={2} />
    </Frame>
  );
}

function RecentRows({ env, s, entries, click }: { env: WidgetEnv; s: Surface; entries: WidgetRecentMatch[]; click: WidgetClick }) {
  const { t, snapshot } = env;

  return (
    <Col gap={6} width="match_parent">
      <Meta s={s} text={t('widget.recent')} />
      {entries.map((entry, index) => (
        <Row
          key={`${entry.meetingId ?? entry.label}-${index}`}
          width="match_parent"
          gap={8}
          click={entry.meetingId ? appLink(snapshot.scheme, `match/${encodeURIComponent(entry.meetingId)}`) : click}
        >
          <Box width={40}>
            <Meta s={s} text={shortDate(entry.date)} />
          </Box>
          <Grow>
            <Txt text={entry.opponent ? t('widget.vs', { team: entry.opponent }) : entry.label} size={13} color={s.text} />
          </Grow>
          <Txt text={formatDelta(entry.delta) ?? ''} size={13} weight="700" color={s.text} />
        </Row>
      ))}
    </Col>
  );
}

export function TtrWidget({ env, dark, width, height }: Props) {
  const { snapshot, t } = env;
  const s = getSurface('board', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const click = getClick(snapshot);

  if (!snapshot.nuid && snapshot.ttr === undefined) {
    return <Message env={env} s={s} layout={layout} height={height} text={t('widget.noPlayer')} hint={t('widget.noPlayerHint')} click={click} />;
  }

  if (snapshot.ttr === undefined) {
    return <Message env={env} s={s} layout={layout} height={height} text={t('widget.noValue')} hint={t('widget.notLoaded')} click={click} />;
  }

  const variant = pickVariant(layout);
  const ttr = String(snapshot.ttr);
  const asOf = formatAsOf(env, snapshot.meAt);
  // Ohne myTischtennis (nur der öffentliche Wert) oder bei abgelaufener Verbindung gibt es keine Änderung und keinen Verlauf
  const note = snapshot.needsLogin ? t('widget.needsLogin') : snapshot.source === 'public' ? t('widget.publicOnly') : null;
  const delta = note ? null : formatDelta(snapshot.delta30);
  const series = note ? [] : snapshot.series;
  // Bei abgelaufener Verbindung steht das Datum des letzten Werts in der Überschrift
  const staleLabel = snapshot.needsLogin && asOf ? `${t('widget.ttr')} · ${asOf}` : t('widget.ttr');
  const labelWithAsOf = asOf ? `${t('widget.ttr')} · ${asOf}` : t('widget.ttr');
  const pillText = delta ? `${delta} · ${t('widget.days30')}` : null;
  const padX = variant === '2x1' || variant === '4x1' ? PAD_H_ONE_ROW : PAD_H;
  const innerWidth = Math.max(0, width - padX * 2);

  const stats = [
    { label: t('widget.qttr'), value: snapshot.qttr !== undefined ? String(snapshot.qttr) : '–' },
    { label: t('widget.best'), value: snapshot.maxTtr !== undefined ? String(snapshot.maxTtr) : '–' },
    { label: t('widget.winRate'), value: snapshot.winRate !== undefined ? `${snapshot.winRate} %` : '–' },
  ];

  // Ohne einen einzigen Wert (nur öffentlicher Wert) bleibt die Reihe weg statt dreimal "–" zu zeigen
  const hasStats = snapshot.qttr !== undefined || snapshot.maxTtr !== undefined || snapshot.winRate !== undefined;
  const statsRow = hasStats ? (
    <Row width="match_parent" justify="space-between" align="flex-start">
      {stats.map((stat) => (
        <StatColumn key={stat.label} s={s} value={stat.value} label={stat.label} />
      ))}
    </Row>
  ) : null;

  if (variant === '2x1') {
    return (
      <Frame surface={s} oneRow dir="row" align="center" justify="space-between" click={click}>
        <Col>
          <Label s={s} text={t('widget.ttr')} />
          <BigNumber s={s} text={ttr} size={FONT.num3} />
        </Col>
        {delta ? <Pill s={s} text={delta} /> : null}
      </Frame>
    );
  }

  if (variant === '4x1') {
    const qttr = snapshot.qttr !== undefined && !note ? String(snapshot.qttr) : null;
    const gaps = 12;
    const fixed =
      estimateTextWidth(ttr, FONT.num3, true) +
      (delta ? estimateTextWidth(delta, FONT.meta, true) + 16 + gaps : 0) +
      (qttr ? Math.max(estimateTextWidth(qttr, FONT.num5, true), estimateTextWidth(t('widget.qttr'), FONT.meta)) + gaps : 0) +
      gaps;
    const sparkWidth = innerWidth - fixed;

    return (
      <Frame surface={s} oneRow dir="row" align="center" gap={gaps} click={click}>
        <Col>
          <Label s={s} text={staleLabel} />
          <BigNumber s={s} text={ttr} size={FONT.num3} />
        </Col>
        {delta ? <Pill s={s} text={delta} /> : null}
        {note ? (
          <Grow>
            <Meta s={s} text={note} lines={2} />
          </Grow>
        ) : sparkWidth >= 40 ? (
          <Grow>
            <Spark s={s} values={series} width={sparkWidth} height={36} />
          </Grow>
        ) : null}
        {qttr ? (
          <Col align="flex-end">
            <Meta s={s} text={t('widget.qttr')} />
            <BigNumber s={s} text={qttr} size={FONT.num5} />
          </Col>
        ) : null}
      </Frame>
    );
  }

  if (variant === '2x2') {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Label s={s} text={staleLabel} />
        <Col gap={6}>
          <BigNumber s={s} text={ttr} size={FONT.num1} />
          {pillText ? <Pill s={s} text={pillText} /> : null}
        </Col>
        <Meta s={s} text={note ?? asOf ?? ' '} lines={note ? 2 : 1} />
      </Frame>
    );
  }

  if (variant === '3x2') {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Row width="match_parent" gap={8}>
          <Label s={s} text={staleLabel} />
          <Grow align="flex-end">
            <Meta s={s} text={note ?? asOf ?? ''} />
          </Grow>
        </Row>
        <Row align="flex-end" gap={10}>
          <BigNumber s={s} text={ttr} size={FONT.num2} />
          {pillText ? <Pill s={s} text={pillText} /> : null}
        </Row>
        {series.length >= 2 ? <Spark s={s} values={series} width={innerWidth} height={44} fullWidth /> : null}
      </Frame>
    );
  }

  // Ab hier breit: Kopf mit Zahl, Pille oder Hinweis und Verlauf
  const sparkWidth = Math.round(Math.min(140, innerWidth * 0.42));
  const head = (
    <Row width="match_parent" align="flex-start" gap={8}>
      <Grow>
        <Col gap={6}>
          <Label s={s} text={labelWithAsOf} />
          <BigNumber s={s} text={ttr} size={FONT.num2} />
          {pillText ? <Pill s={s} text={pillText} /> : note ? <Meta s={s} text={note} lines={2} /> : null}
        </Col>
      </Grow>
      {series.length >= 2 ? (
        <Box style={{ marginTop: 18 }}>
          <Spark s={s} values={series} width={sparkWidth} height={56} />
        </Box>
      ) : null}
    </Row>
  );

  if (variant === '4x2') {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        {head}
        {statsRow ? <Divider s={s} /> : null}
        {statsRow}
      </Frame>
    );
  }

  if (variant === '4x3') {
    const recent = note ? [] : snapshot.recent.slice(0, 3);

    return (
      <Frame surface={s} gap={10} click={click}>
        {head}
        {statsRow}
        {recent.length > 0 ? <Divider s={s} /> : null}
        {recent.length > 0 ? <RecentRows env={env} s={s} entries={recent} click={click} /> : null}
      </Frame>
    );
  }

  // 4x4: der Verlauf über die ganze Breite, vier letzte Spiele
  const recent = note ? [] : snapshot.recent.slice(0, 4);

  return (
    <Frame surface={s} gap={10} click={click}>
      <Row width="match_parent" align="flex-end" justify="space-between">
        <Col gap={6}>
          <Label s={s} text={labelWithAsOf} />
          <BigNumber s={s} text={ttr} size={FONT.num1} />
        </Col>
        {pillText ? <Pill s={s} text={pillText} /> : null}
      </Row>
      {note ? <Meta s={s} text={note} lines={2} /> : series.length >= 2 ? <Spark s={s} values={series} width={innerWidth} height={64} fullWidth /> : null}
      {statsRow}
      {recent.length > 0 ? <Divider s={s} /> : null}
      {recent.length > 0 ? <RecentRows env={env} s={s} entries={recent} click={click} /> : null}
    </Frame>
  );
}
