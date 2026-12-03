'use no memo';

import { SvgWidget, type ColorProp } from 'react-native-android-widget';

import type { ShortcutTarget } from './config';
import type { WidgetEnv } from './env';
import { getWidgetLayout } from './ui/layout';
import { buildIconSvg } from './ui/icons';
import { appLink, Box, Col, Frame, Txt, type WidgetClick } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// Das Widget "Schnellzugriff" nach dem Board "Shortcuts": Kacheln mit Symbol und Name, jede öffnet einen Link der App.
// 4x1 vier Kacheln, 2x2 ein Raster, 2x1 zwei Kacheln. Welche Ziele, wählt man in den Einstellungen des Widgets.
// Reine Funktion der Daten (kein Hook, deshalb "use no memo").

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

/** Der Link jeder Kachel. Ohne Spieler führt "Profil", ohne Verein "Verein" zur Suche. */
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

/** Platzhalter, damit eine unvollständige Reihe des Rasters die Kachelbreite behält. */
function Spacer() {
  return <Box flex={1} height="match_parent" />;
}

export function ShortcutsWidget({ env, dark, width, height }: Props) {
  const s = getSurface('neutral', dark, env.accent, env.foreground);
  const layout = getWidgetLayout(width, height);
  const tiles = getTiles(env);

  // Eine Zeile hoch: schmal zwei Kacheln (2x1), sonst alle in einer Reihe (4x1). Auch 4x2 bleibt eine Reihe.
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

  // Sonst ein Raster mit zwei Spalten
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
