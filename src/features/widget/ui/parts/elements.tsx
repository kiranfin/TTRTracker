'use no memo';

import { FlexWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';
import { buildSparklineSvg } from '../../sparkline';
import { FONT, type Surface } from '../theme';
import { Box, color, Txt, Row, Col, BigNumber, Meta, type WidgetClick, Grow } from './primitives';

/** Pill: small tag with a background, e.g. "+18 · 30 days" or "Home". */
export function Pill({ s, text }: { s: Surface; text: string }) {
  return (
    <Box style={{ backgroundColor: color(s.pillBg), borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Txt text={text} size={FONT.meta} weight="600" color={s.pillText} />
    </Box>
  );
}

/** Button that opens a link of the app. */
export function Button({ s, text, uri }: { s: Surface; text: string; uri: string }) {
  return (
    <Box
      click={{ uri }}
      style={{ backgroundColor: color(s.buttonBg), borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 }}
    >
      <Txt text={text} size={FONT.label} weight="700" color={s.buttonText} />
    </Box>
  );
}

/** Dot and text, e.g. "Live" or "Running now". */
export function LiveTag({ s, text }: { s: Surface; text: string }) {
  return (
    <Row gap={6}>
      <Box width={8} height={8} style={{ backgroundColor: color(s.liveDot), borderRadius: 4 }} />
      <Txt text={text} size={FONT.label} weight="700" color={s.live} />
    </Row>
  );
}

export type SegmentState = 'won' | 'lost' | 'open';

// The library cannot draw a component that returns null (the tree breaks then): where there is nothing to
// show, an empty box without a size comes. Whoever draws in a column with spacing checks first and leaves the
// block out.
function Empty() {
  return <Box width={0} height={0} />;
}

/** A row of small bars: won, lost, open. Empty without matches. */
export function Segments({ s, states }: { s: Surface; states: SegmentState[] }) {
  if (states.length === 0) return <Empty />;

  const fill = { won: s.segWon, lost: s.segLost, open: s.segOpen } as const;

  return (
    <Row width="match_parent" gap={3}>
      {states.map((state, index) => (
        <Box key={index} flex={1} height={6} style={{ backgroundColor: color(fill[state]), borderRadius: 3 }} />
      ))}
    </Row>
  );
}

/** Date tile: top, big, bottom ("Sa", "06", "Dez"). Only the big line carries the accent, the small ones step back. */
export function DateTile({ s, top, big, bottom }: { s: Surface; top: string; big: string; bottom?: string }) {
  return (
    <Col width={46} align="center" style={{ backgroundColor: color(s.tileBg), borderRadius: 12, paddingVertical: 5 }}>
      <Txt text={top} size={10} weight="600" color={s.muted} align="center" />
      <Txt text={big} size={18} weight="700" color={s.tileText} align="center" />
      {bottom ? <Txt text={bottom} size={10} weight="600" color={s.muted} align="center" /> : null}
    </Col>
  );
}

/** Crest: circle with the initials of the team. */
export function Crest({ s, initials, size = 28 }: { s: Surface; initials: string; size?: number }) {
  return (
    <Box
      width={size}
      height={size}
      align="center"
      justify="center"
      style={{ backgroundColor: color(s.tileBg), borderRadius: size / 2 }}
    >
      <Txt text={initials || '?'} size={FONT.meta} weight="700" color={s.tileText} align="center" />
    </Box>
  );
}

export function Divider({ s }: { s: Surface }) {
  return <Box width="match_parent" height={1} style={{ backgroundColor: color(s.line) }} />;
}

/** Vertical line between two halves. */
export function VerticalRule({ s }: { s: Surface }) {
  return <Box width={1} height="match_parent" style={{ backgroundColor: color(s.verticalRule) }} />;
}

/** Bar with progress (0 to 1) on a lighter track, 8 high. */
export function ProgressBar({ s, fraction }: { s: Surface; fraction: number }) {
  const filled = Math.round(Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0)) * 1000);

  return (
    <Row width="match_parent" height={8} style={{ backgroundColor: color(s.track), borderRadius: 4, overflow: 'hidden' }}>
      {filled > 0 ? <Box flex={filled} height={8} style={{ backgroundColor: color(s.text), borderRadius: 4 }} /> : null}
      {filled < 1000 ? <Box flex={1000 - filled} height={8} /> : null}
    </Row>
  );
}

// Dimensions of the ring in the board: 84 wide, radius 36, stroke 8
const RING_VIEW = 84;

const RING_RADIUS = 36;

const RING_STROKE = 8;

function buildRingSvg(size: number, fraction: number, track: string, line: string) {
  const circumference = 2 * Math.PI * RING_RADIUS;
  const center = RING_VIEW / 2;
  const base = `<circle cx="${center}" cy="${center}" r="${RING_RADIUS}" fill="none" stroke-width="${RING_STROKE}"`;
  let progress = '';

  if (fraction >= 1) {
    progress = `${base} stroke="${line}"/>`;
  } else if (fraction > 0.005) {
    progress =
      `${base} stroke="${line}" stroke-linecap="round" stroke-dasharray="${(circumference * fraction).toFixed(1)} ${circumference.toFixed(1)}"` +
      ` transform="rotate(-90 ${center} ${center})"/>`;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${RING_VIEW} ${RING_VIEW}">` +
    `${base} stroke="${track}"/>${progress}</svg>`
  );
}

/** Ring with progress (0 to 1) and content in the middle. */
export function Ring({ s, fraction, size = RING_VIEW, children }: { s: Surface; fraction: number; size?: number; children?: unknown }) {
  const safe = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));

  return (
    <OverlapWidget style={{ width: size, height: size }}>
      <SvgWidget svg={buildRingSvg(size, safe, s.track, s.text)} style={{ width: size, height: size }} />
      <FlexWidget style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{children}</FlexWidget>
    </OverlapWidget>
  );
}

/** The last singles as dots: won filled, lost as a ring, the newest on the right. */
export function ResultDots({ s, results }: { s: Surface; results: ('w' | 'l')[] }) {
  return (
    <Row gap={5}>
      {results.map((result, index) => (
        <Box
          key={index}
          width={14}
          height={14}
          style={
            result === 'w'
              ? { backgroundColor: color(s.text), borderRadius: 7 }
              : { borderWidth: 2, borderColor: color(s.dotLost), borderRadius: 7 }
          }
        />
      ))}
    </Row>
  );
}

/** Key figure with a label below: "1531" and "Q-TTR". */
export function StatColumn({ s, value, label, align = 'flex-start' }: { s: Surface; value: string; label: string; align?: 'flex-start' | 'center' | 'flex-end' }) {
  return (
    <Col gap={2} align={align}>
      <BigNumber s={s} text={value} size={FONT.num5} />
      <Meta s={s} text={label} />
    </Col>
  );
}

type ListRowProps = {
  s: Surface;
  pos: string;
  name: string;
  value: string;
  // Color of the value: green, red or normal
  tone?: 'up' | 'down' | 'plain';
  // The own row, highlighted
  me?: boolean;
  click?: WidgetClick;
};

/** Row of a list: place or number, name, value (table, singles of a meeting). */
export function TableRowView({ s, pos, name, value, tone = 'plain', me, click }: ListRowProps) {
  const valueColor = tone === 'up' ? s.up : tone === 'down' ? s.down : s.text;
  const nameColor = me ? s.accentText : s.text;
  const posColor = me ? s.accentText : s.muted;
  const weight = me ? '700' : '400';

  return (
    <Row
      width="match_parent"
      gap={8}
      click={click}
      style={{
        paddingVertical: 4,
        paddingHorizontal: me ? 6 : 0,
        ...(me ? { backgroundColor: color(s.rowBg), borderRadius: 8 } : {}),
      }}
    >
      <Box width={18}>
        <Txt text={pos} size={13} weight={weight} color={posColor} align="right" />
      </Box>
      <Grow>
        <Txt text={name} size={13} weight={weight} color={nameColor} />
      </Grow>
      <Txt text={value} size={13} weight={me ? '700' : '600'} color={valueColor} align="right" />
    </Row>
  );
}

/** History line in the color of the text. Empty without at least two values (callers check that beforehand). */
export function Spark({ s, values, width, height, fullWidth }: { s: Surface; values: number[]; width: number; height: number; fullWidth?: boolean }) {
  const svg = buildSparklineSvg(values, Math.round(width), Math.round(height), s.text, { fullWidth });

  return svg ? <SvgWidget svg={svg} style={{ width: Math.round(width), height: Math.round(height) }} /> : <Empty />;
}
