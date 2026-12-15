'use no memo';

import { formatAsOf, formatDelta, type WidgetEnv } from './env';
import { getWidgetLayout, type WidgetLayout, type WidgetRows, type WidgetWidthClass } from './ui/layout';
import { appLink, BigNumber, Box, Col, Crest, Divider, Frame, Grow, Label, Meta, Row, Title, Txt, type WidgetClick } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// The "Favorites" widget after the board "Favorites": neutral surface, the favorite players sorted by TTR,
// the own value is ranked in. Drawing only happens from storage (favorites.ts), never with a fetch of its
// own. Pure function of the data (no hook, hence "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = 'chips' | 'stack' | 'list';

// How many entries (with the own one) the variants show
const CHIP_COUNT: Record<WidgetWidthClass, number> = { narrow: 1, mid: 2, wide: 3 };
const STACK_COUNT: Record<WidgetRows, number> = { 1: 1, 2: 2, 3: 4, 4: 6 };
const LIST_COUNT: Record<WidgetRows, number> = { 1: 3, 2: 4, 3: 6, 4: 8 };

type Line = {
  key: string;
  name: string;
  short: string;
  initials: string;
  ttr?: number;
  delta?: number;
  me: boolean;
  click: WidgetClick;
};

// One row high: side by side, narrow without rows below each other (2x2) as a stack, otherwise the list
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return 'chips';

  return w === 'narrow' ? 'stack' : 'list';
}

/** "Lena Beispiel" becomes "Lena B.", a single word stays. */
function getShortName(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length < 2) return name.trim();

  return `${words[0]} ${words[words.length - 1].charAt(0).toUpperCase()}.`;
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
}

function getPlayerLink(scheme: string, player: { nuid: string; name: string; clubName?: string; organization?: string; clubNumber?: string }) {
  const query = [
    `title=${encodeURIComponent(player.name)}`,
    player.clubName ? `clubName=${encodeURIComponent(player.clubName)}` : '',
    player.organization ? `organization=${encodeURIComponent(player.organization)}` : '',
    player.clubNumber ? `clubNumber=${encodeURIComponent(player.clubNumber)}` : '',
  ]
    .filter(Boolean)
    .join('&');

  return appLink(scheme, `player/${encodeURIComponent(player.nuid)}?${query}`);
}

/** All rows sorted by TTR, the own one in between. Players without a value go to the end. */
function getLines(env: WidgetEnv): Line[] {
  const { t, snapshot, favorites } = env;
  const scheme = snapshot.scheme;
  // If the own player is also a favorite, the own row counts
  const lines = favorites.players
    .filter((player) => player.nuid !== snapshot.nuid)
    .map<Line>((player) => ({
      key: player.nuid,
      name: player.name,
      short: getShortName(player.name),
      initials: getInitials(player.name),
      ttr: player.ttr,
      delta: player.delta,
      me: false,
      click: getPlayerLink(scheme, player),
    }));

  if (snapshot.ttr !== undefined) {
    const you = t('widget.favoritesYou');

    lines.push({
      key: 'me',
      name: you,
      short: you,
      initials: getInitials(you),
      ttr: snapshot.ttr,
      delta: snapshot.delta30,
      me: true,
      click: snapshot.nuid ? appLink(scheme, `player/${encodeURIComponent(snapshot.nuid)}`) : 'app',
    });
  }

  return lines.sort((left, right) => (right.ttr ?? -1) - (left.ttr ?? -1));
}

function ttrText(line: Line) {
  return line.ttr === undefined ? '-' : String(line.ttr);
}

function deltaColor(s: Surface, delta: number | undefined) {
  if (delta === undefined || delta === 0) return s.muted;

  return delta > 0 ? s.up : s.down;
}

function deltaText(delta: number | undefined) {
  return delta === 0 ? '0' : (formatDelta(delta) ?? '');
}

function Message({ env, s, layout }: { env: WidgetEnv; s: Surface; layout: WidgetLayout }) {
  const { t } = env;
  const click = appLink(env.snapshot.scheme, 'favorites');

  if (layout.rows === 1) {
    return (
      <Frame surface={s} oneRow justify="center" click={click}>
        <Label s={s} text={t('widget.favorites')} />
        <Title s={s} text={t('widget.favoritesNone')} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} justify="space-between" click={click}>
      <Label s={s} text={t('widget.favorites')} />
      <Txt text={t('widget.favoritesNone')} size={FONT.title} weight="600" color={s.text} lines={3} />
      <Meta s={s} text={t('widget.favoritesNoneHint')} lines={3} />
    </Frame>
  );
}

/** One column of the 4x1 widget: name, value, change. */
function ChipView({ s, line }: { s: Surface; line: Line }) {
  return (
    <Grow click={line.click}>
      <Col align="flex-start">
        <Txt text={line.short} size={FONT.meta} weight={line.me ? '700' : '400'} color={line.me ? s.accentText : s.muted} />
        <BigNumber s={s} text={ttrText(line)} size={FONT.num5} />
        <Txt text={deltaText(line.delta)} size={FONT.meta} weight="600" color={deltaColor(s, line.delta)} />
      </Col>
    </Grow>
  );
}

function ChipsView({ env, s, layout, lines }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; lines: Line[] }) {
  return (
    <Frame surface={s} oneRow dir="row" align="center" gap={12} click={appLink(env.snapshot.scheme, 'favorites')}>
      {lines.slice(0, CHIP_COUNT[layout.w]).map((line) => (
        <ChipView key={line.key} s={s} line={line} />
      ))}
    </Frame>
  );
}

/** One entry of the narrow widget (2x2): name, below it value and change. */
function StackItem({ s, line }: { s: Surface; line: Line }) {
  return (
    <Col gap={2} width="match_parent" click={line.click}>
      <Txt text={line.short} size={FONT.meta} weight={line.me ? '700' : '400'} color={line.me ? s.accentText : s.muted} />
      <Row gap={6} align="flex-end">
        <BigNumber s={s} text={ttrText(line)} size={FONT.num4} />
        <Txt text={deltaText(line.delta)} size={FONT.meta} weight="600" color={deltaColor(s, line.delta)} />
      </Row>
    </Col>
  );
}

function StackView({ env, s, layout, lines }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; lines: Line[] }) {
  const shown = lines.slice(0, STACK_COUNT[layout.rows]);

  return (
    <Frame surface={s} justify="space-between" click={appLink(env.snapshot.scheme, 'favorites')}>
      <Label s={s} text={env.t('widget.favorites')} />
      <Col gap={6} width="match_parent">
        {shown.map((line, index) => (
          <Col key={line.key} gap={6} width="match_parent">
            {index > 0 ? <Divider s={s} /> : null}
            <StackItem s={s} line={line} />
          </Col>
        ))}
      </Col>
    </Frame>
  );
}

/** One row of the list: initials, name, value, change. The own one is highlighted. */
function FavoriteLine({ s, line }: { s: Surface; line: Line }) {
  return (
    <Row
      width="match_parent"
      gap={8}
      click={line.click}
      style={{
        paddingVertical: 3,
        paddingHorizontal: line.me ? 6 : 0,
        ...(line.me ? { backgroundColor: s.rowBg as never, borderRadius: 8 } : {}),
      }}
    >
      <Crest s={s} initials={line.initials} size={24} />
      <Grow>
        <Txt text={line.name} size={13} weight={line.me ? '700' : '400'} color={line.me ? s.accentText : s.text} />
      </Grow>
      <Box width={40}>
        <Txt text={ttrText(line)} size={13} weight="700" color={s.text} align="right" />
      </Box>
      <Box width={30}>
        <Txt text={deltaText(line.delta)} size={12} weight="600" color={deltaColor(s, line.delta)} align="right" />
      </Box>
    </Row>
  );
}

function ListView({ env, s, layout, lines }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; lines: Line[] }) {
  const { t } = env;
  const shown = lines.slice(0, LIST_COUNT[layout.rows]);
  const total = env.favorites.players.length;
  const shownPlayers = shown.filter((line) => !line.me).length;
  // The 4x2 widget names the period of the change, the larger ones the state, the 4x4 says when favorites are
  // missing
  const meta = layout.rows === 2 ? t('widget.favoritesDays30') : (formatAsOf(env, env.favorites.asOf) ?? '');
  const more = layout.rows === 4 && total > shownPlayers;

  return (
    <Frame surface={s} gap={2} justify="flex-start" click={appLink(env.snapshot.scheme, 'favorites')}>
      <Row width="match_parent" justify="space-between" style={{ marginBottom: 4 }}>
        <Grow>
          <Label s={s} text={t('widget.favorites')} />
        </Grow>
        <Meta s={s} text={meta} />
      </Row>
      {shown.map((line) => (
        <FavoriteLine key={line.key} s={s} line={line} />
      ))}
      {more ? (
        <Col width="match_parent" gap={6} style={{ marginTop: 6 }}>
          <Divider s={s} />
          <Meta s={s} text={t('widget.favoritesMore', { shown: shownPlayers, total })} />
        </Col>
      ) : null}
    </Frame>
  );
}

export function FavoritesWidget({ env, dark, width, height }: Props) {
  const s = getSurface('surface', dark, env.accent);
  const layout = getWidgetLayout(width, height);

  // Without favorites there is nothing to order, even if the own value is there
  if (env.favorites.players.length === 0) return <Message env={env} s={s} layout={layout} />;

  const lines = getLines(env);
  const variant = pickVariant(layout);

  if (variant === 'chips') return <ChipsView env={env} s={s} layout={layout} lines={lines} />;
  if (variant === 'stack') return <StackView env={env} s={s} layout={layout} lines={lines} />;

  return <ListView env={env} s={s} layout={layout} lines={lines} />;
}
