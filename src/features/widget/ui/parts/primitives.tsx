'use no memo';

import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import { FONT, PAD_H, PAD_H_ONE_ROW, PAD_V, PAD_V_ONE_ROW, RADIUS, type Surface } from '../theme';

// The building blocks of the widgets, all as functions that return FlexWidget, TextWidget or SvgWidget (the
// library only knows these). Structure and dimensions follow the blocks in the design canvas. The library has
// no color-mix, no gap (only flexGap) and never wraps text when maxLines is 1.

export const color = (value: string) => value as ColorProp;

/** Tap on a surface: open the app or a link of the app. */
export type WidgetClick = 'app' | { uri: string };

export function clickProps(click?: WidgetClick): { clickAction?: string; clickActionData?: Record<string, unknown> } {
  if (!click) return {};
  if (click === 'app') return { clickAction: 'OPEN_APP' };

  return { clickAction: 'OPEN_URI', clickActionData: { uri: click.uri } };
}

/** Link in the app, with the scheme of the running variant (dev has another one). */
export function appLink(scheme: string, path: string) {
  return { uri: `${scheme}://${path}` };
}

// The library reads every key in the style, also undefined: do not pass keys without a value at all.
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
  // Further style values (background, rounding, spacing)
  style?: Record<string, unknown>;
};

/** A box with direction, alignment and spacing of the children. Basis of all other blocks. */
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

/** Takes the free room of a row (for text that gets truncated). */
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
  // Height of the widget and of the drawn variant: if there is more room, the content is vertically centered
  height?: number;
  designHeight?: number;
  // Eigener Innenabstand (Kacheln des Schnellzugriffs liegen enger am Rand)
  pad?: number;
};

/** The surface of the widget: color, corners, padding, the whole surface tappable. */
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
  // Text never wraps (one line, ellipsis), only hints may take two lines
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

/** Heading: 12, semibold. Accent on the neutral surface, muted on the accent. */
export const Label = ({ s, text, lines, align }: TextPartProps) => (
  <Txt text={text} size={FONT.label} weight="600" color={s.label} lines={lines} align={align} />
);

/** Secondary: 11, muted. */
export const Meta = ({ s, text, lines, align }: TextPartProps) => (
  <Txt text={text} size={FONT.meta} color={s.muted} lines={lines} align={align} />
);

/** Titel: 14 (oder kleiner), halbfett. */
export const Title = ({ s, text, lines, align, size = FONT.title }: TextPartProps & { size?: number }) => (
  <Txt text={text} size={size} weight="600" color={s.text} lines={lines} align={align} />
);

/** Big number, bold: 44, 36, 28, 20 or 15. */
export const BigNumber = ({ s, text, size }: { s: Surface; text: string; size: number }) => (
  <Txt text={text} size={size} weight="700" color={s.text} />
);
