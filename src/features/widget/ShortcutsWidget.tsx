'use no memo';

import { SvgWidget, type ColorProp } from 'react-native-android-widget';

import type { ShortcutTarget } from './config';
import type { WidgetEnv } from './env';
import { getWidgetLayout } from './ui/layout';
import { buildIconSvg } from './ui/icons';
import { appLink, Box, Col, Frame, Txt, type WidgetClick } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// The "Quick access" widget after the board "Shortcuts": tiles with icon and name, each opens a link of the app.
// 4x1 four tiles, 2x2 a grid, 2x1 two tiles. Which targets is chosen in the settings of the widget.
// Pure function of the data (no hook, hence "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

const TILE_GAP = 8;
const TILE_PAD = 10;
const ICON_SIZE = 20;

type Tile = { target: ShortcutTarget; label: string; click: WidgetClick };

const LABEL_KEYS = {
  search: 'widget.shortcutSearch',
  profile: 'widget.shortcutProfile',
  club: 'widget.shortcutClub',
  calculator: 'widget.shortcutCalculator',
  favorites: 'widget.shortcutFavorites',
  leagues: 'widget.shortcutLeagues',
  rankings: 'widget.shortcutRankings',
} as const;

/** The link of each tile. Without a player "Profile" leads to the search, without a club "Club" does. */
function getTiles(env: WidgetEnv): Tile[] {
  const { t, snapshot, club } = env;
  const scheme = snapshot.scheme;

  function link(target: ShortcutTarget): string {
    switch (target) {
      case 'profile':
        return snapshot.nuid ? `player/${encodeURIComponent(snapshot.nuid)}` : 'search';
      case 'club':
        return club ? `club/${encodeURIComponent(club.organization)}:${encodeURIComponent(club.clubNumber)}` : 'search';
      case 'calculator':
        return 'player/ttr-calculator';
      default:
        return target;
    }
  }

  return env.shortcuts.map((target) => ({ target, label: t(LABEL_KEYS[target]), click: appLink(scheme, link(target)) }));
}

function TileView({ s, tile }: { s: Surface; tile: Tile }) {
  return (
    <Col
      flex={1}
      height="match_parent"
      align="center"
      justify="center"
      gap={4}
      click={tile.click}
      style={{ backgroundColor: s.tileBg as ColorProp, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 4 }}
    >
      <SvgWidget svg={buildIconSvg(tile.target, s.tileText, ICON_SIZE)} style={{ width: ICON_SIZE, height: ICON_SIZE }} />
      <Txt text={tile.label} size={FONT.meta} weight="600" color={s.text} align="center" />
    </Col>
  );
}

/** Placeholder so an incomplete row of the grid keeps the tile width. */
function Spacer() {
  return <Box flex={1} height="match_parent" />;
}

export function ShortcutsWidget({ env, dark, width, height }: Props) {
  const s = getSurface('surface', dark, env.accent);
  const layout = getWidgetLayout(width, height);
  const tiles = getTiles(env);

  // One row high: narrow two tiles (2x1), otherwise all in one row (4x1). 4x2 also stays one row.
  if (layout.rows === 1 || (layout.rows === 2 && layout.w === 'wide')) {
    const shown = layout.w === 'narrow' ? tiles.slice(0, 2) : tiles;

    return (
      <Frame surface={s} pad={TILE_PAD} dir="row" gap={TILE_GAP}>
        {shown.map((tile) => (
          <TileView key={tile.target} s={s} tile={tile} />
        ))}
      </Frame>
    );
  }

  // Otherwise a grid with two columns
  const lines: Tile[][] = [];

  for (let index = 0; index < tiles.length; index += 2) lines.push(tiles.slice(index, index + 2));

  return (
    <Frame surface={s} pad={TILE_PAD} gap={TILE_GAP}>
      {lines.map((line) => (
        <Box key={line[0].target} dir="row" flex={1} width="match_parent" gap={TILE_GAP}>
          {line.map((tile) => (
            <TileView key={tile.target} s={s} tile={tile} />
          ))}
          {line.length < 2 ? <Spacer /> : null}
        </Box>
      ))}
    </Frame>
  );
}
