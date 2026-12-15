'use no memo';

import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import { buildSparklineSvg } from '../sparkline';
import { FONT, PAD_H, PAD_H_ONE_ROW, PAD_V, PAD_V_ONE_ROW, RADIUS, type Surface } from './theme';

// Die Bausteine der Widgets, alle als Funktionen, die FlexWidget, TextWidget oder SvgWidget liefern (die Bibliothek
// kennt nur diese). Aufbau und Maße folgen den Bausteinen im Design Canvas. Die Bibliothek hat kein color-mix, kein
// gap (nur flexGap) und bricht Text nie um, wenn maxLines 1 ist.

const color = (value: string) => value as ColorProp;

/** Tipp auf eine Fläche: die App öffnen oder einen Link der App. */
export type WidgetClick = 'app' | { uri: string };

export function clickProps(click?: WidgetClick): { clickAction?: string; clickActionData?: Record<string, unknown> } {
  if (!click) return {};
  if (click === 'app') return { clickAction: 'OPEN_APP' };

  return { clickAction: 'OPEN_URI', clickActionData: { uri: click.uri } };
}

/** Link in der App, mit dem Schema der laufenden Variante (Dev hat ein anderes). */
export function appLink(scheme: string, path: string) {
  return { uri: `${scheme}://${path}` };
}

// Die Bibliothek liest jeden Schlüssel im Stil, auch undefined: Schlüssel ohne Wert gar nicht erst mitgeben.
function compact<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}

type BoxProps = {
  children?: unknown;
  dir?: 'row' | 'column';
  align?: 'flex-start' | 'center' | 'flex-end';
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  gap?: number;
  flex?: number;
  width?: 'match_parent' | 'wrap_content' | number;
  height?: 'match_parent' | 'wrap_content' | number;
  click?: WidgetClick;
  // Weitere Stilwerte (Hintergrund, Rundung, Abstände)
  style?: Record<string, unknown>;
};

/** Ein Kasten mit Richtung, Ausrichtung und Abstand der Kinder. Grundlage aller anderen Bausteine. */
export function Box({ children, dir = 'column', align, justify, gap, flex, width, height, click, style }: BoxProps) {
  return (
    <FlexWidget
      {...clickProps(click)}
      style={compact({ flexDirection: dir, alignItems: align, justifyContent: justify, flexGap: gap, flex, width, height, ...style })}
    >
      {children}
    </FlexWidget>
  );
}

export const Row = (props: Omit<BoxProps, 'dir'>) => Box({ align: 'center', ...props, dir: 'row' });
export const Col = (props: Omit<BoxProps, 'dir'>) => Box({ ...props, dir: 'column' });

/** Nimmt den freien Platz einer Zeile (für Text, der gekürzt wird). */
export const Grow = (props: Omit<BoxProps, 'flex'>) => Box({ ...props, flex: 1 });

type FrameProps = {
  surface: Surface;
  children?: unknown;
  click?: WidgetClick;
  // Eine Zeile hoch: kleinerer Innenabstand
  oneRow?: boolean;
  dir?: 'row' | 'column';
  align?: 'flex-start' | 'center' | 'flex-end';
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  gap?: number;
  // Höhe des Widgets und der gezeichneten Fassung: ist mehr Platz da, sitzt der Inhalt vertikal zentriert
  height?: number;
  designHeight?: number;
  // Eigener Innenabstand (Kacheln des Schnellzugriffs liegen enger am Rand)
  pad?: number;
};

/** Die Fläche des Widgets: Farbe, Ecken, Innenabstand, ganze Fläche tippbar. */
export function Frame({ surface, children, click = 'app', oneRow, dir = 'column', align, justify, gap, height, designHeight, pad }: FrameProps) {
  const padV = pad ?? (oneRow ? PAD_V_ONE_ROW : PAD_V);
  const padH = pad ?? (oneRow ? PAD_H_ONE_ROW : PAD_H);
  const centered = height !== undefined && designHeight !== undefined && height > designHeight + 12;

  return (
    <FlexWidget
      {...clickProps(click)}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: color(surface.background),
        borderRadius: RADIUS,
        paddingVertical: padV,
        paddingHorizontal: padH,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <FlexWidget
        style={compact({
          width: 'match_parent' as const,
          height: centered ? designHeight - padV * 2 : ('match_parent' as const),
          flexDirection: dir,
          justifyContent: justify,
          alignItems: align,
          flexGap: gap,
        })}
      >
        {children}
      </FlexWidget>
    </FlexWidget>
  );
}

type TxtProps = {
  text: string;
  size: number;
  color: string;
  weight?: '400' | '600' | '700';
  // Text bricht nie um (eine Zeile, Ellipse), nur Hinweise dürfen zwei Zeilen
  lines?: number;
  align?: 'left' | 'center' | 'right';
};

export function Txt({ text, size, color: textColor, weight = '400', lines = 1, align }: TxtProps) {
  return (
    <TextWidget
      text={text}
      maxLines={lines}
      truncate="END"
      style={compact({ fontSize: size, fontWeight: weight, color: color(textColor), textAlign: align })}
    />
  );
}

type TextPartProps = { s: Surface; text: string; lines?: number; align?: 'left' | 'center' | 'right' };

/** Überschrift: 12, halbfett. Akzent auf der neutralen Fläche, gedämpft auf dem Akzent. */
export const Label = ({ s, text, lines, align }: TextPartProps) => (
  <Txt text={text} size={FONT.label} weight="600" color={s.label} lines={lines} align={align} />
);

/** Nebensächliches: 11, gedämpft. */
export const Meta = ({ s, text, lines, align }: TextPartProps) => (
  <Txt text={text} size={FONT.meta} color={s.muted} lines={lines} align={align} />
);

/** Titel: 14 (oder kleiner), halbfett. */
export const Title = ({ s, text, lines, align, size = FONT.title }: TextPartProps & { size?: number }) => (
  <Txt text={text} size={size} weight="600" color={s.text} lines={lines} align={align} />
);

/** Große Zahl, fett: 44, 36, 28, 20 oder 15. */
export const BigNumber = ({ s, text, size }: { s: Surface; text: string; size: number }) => (
  <Txt text={text} size={size} weight="700" color={s.text} />
);

/** Pille: kleine Marke mit Hintergrund, etwa "+18 · 30 Tage" oder "Heim". */
export function Pill({ s, text }: { s: Surface; text: string }) {
  return (
    <Box style={{ backgroundColor: color(s.pillBg), borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Txt text={text} size={FONT.meta} weight="600" color={s.pillText} />
    </Box>
  );
}

/** Knopf, der einen Link der App öffnet. */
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

/** Punkt und Text, etwa "Live" oder "Läuft gerade". */
export function LiveTag({ s, text }: { s: Surface; text: string }) {
  return (
    <Row gap={6}>
      <Box width={8} height={8} style={{ backgroundColor: color(s.liveDot), borderRadius: 4 }} />
      <Txt text={text} size={FONT.label} weight="700" color={s.live} />
    </Row>
  );
}

export type SegmentState = 'won' | 'lost' | 'open';

// Die Bibliothek kann keine Komponente zeichnen, die null liefert (der Baum bricht dann): wo nichts zu zeigen ist, kommt
// ein leerer Kasten ohne Größe. Wer in einer Spalte mit Abstand zeichnet, prüft vorher selbst und lässt den Baustein weg.
function Empty() {
  return <Box width={0} height={0} />;
}

/** Eine Reihe kleiner Balken: gewonnen, verloren, offen. Ohne Spiele leer. */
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

/** Wappen: Kreis mit den Initialen der Mannschaft. */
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

/** Senkrechter Strich zwischen zwei Hälften. */
export function VerticalRule({ s }: { s: Surface }) {
  return <Box width={1} height="match_parent" style={{ backgroundColor: color(s.verticalRule) }} />;
}

/** Balken mit Fortschritt (0 bis 1) auf einer helleren Spur, 8 hoch. */
export function ProgressBar({ s, fraction }: { s: Surface; fraction: number }) {
  const filled = Math.round(Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0)) * 1000);

  return (
    <Row width="match_parent" height={8} style={{ backgroundColor: color(s.track), borderRadius: 4, overflow: 'hidden' }}>
      {filled > 0 ? <Box flex={filled} height={8} style={{ backgroundColor: color(s.text), borderRadius: 4 }} /> : null}
      {filled < 1000 ? <Box flex={1000 - filled} height={8} /> : null}
    </Row>
  );
}

// Maße des Rings im Board: 84 breit, Radius 36, Strich 8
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

/** Ring mit Fortschritt (0 bis 1) und einem Inhalt in der Mitte. */
export function Ring({ s, fraction, size = RING_VIEW, children }: { s: Surface; fraction: number; size?: number; children?: unknown }) {
  const safe = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));

  return (
    <OverlapWidget style={{ width: size, height: size }}>
      <SvgWidget svg={buildRingSvg(size, safe, s.track, s.text)} style={{ width: size, height: size }} />
      <FlexWidget style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{children}</FlexWidget>
    </OverlapWidget>
  );
}

/** Die letzten Einzel als Punkte: gewonnen gefüllt, verloren als Ring, die neuesten rechts. */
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

/** Kennzahl mit Beschriftung darunter: "1531" und "Q-TTR". */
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
  // Farbe des Werts: grün, rot oder normal
  tone?: 'up' | 'down' | 'plain';
  // Die eigene Zeile, hervorgehoben
  me?: boolean;
  click?: WidgetClick;
};

/** Zeile einer Liste: Platz oder Nummer, Name, Wert (Tabelle, Einzel einer Begegnung). */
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

/** Verlaufslinie in der Farbe der Schrift. Ohne mindestens zwei Werte leer (Aufrufer prüfen das vorher). */
export function Spark({ s, values, width, height, fullWidth }: { s: Surface; values: number[]; width: number; height: number; fullWidth?: boolean }) {
  const svg = buildSparklineSvg(values, Math.round(width), Math.round(height), s.text, { fullWidth });

  return svg ? <SvgWidget svg={svg} style={{ width: Math.round(width), height: Math.round(height) }} /> : <Empty />;
}
