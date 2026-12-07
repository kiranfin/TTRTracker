'use no memo';

import { getTeamShortName } from '@/src/utils/initials';
import type { TableTeamRef } from './config';
import { formatAsOf, type WidgetEnv } from './env';
import type { WidgetTable, WidgetTableRow } from './tables';
import { getWidgetLayout, type WidgetLayout } from './ui/layout';
import { appLink, BigNumber, Box, Col, Frame, Grow, Label, Meta, Row, Title, Txt, type WidgetClick } from './ui/parts';
import { FONT, getSurface, type Surface } from './ui/theme';

// Das Widget "Tabelle" nach dem Board "Table": neutrale Fläche, die Mannschaft wählt man in den Einstellungen des
// Widgets (lang drücken). Groß zeigt es nur den Platz, breit einen Ausschnitt um die eigene Zeile, das Fenster rutscht
// mit der eigenen Zeile. Reine Funktion der Daten (kein Hook, deshalb "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Variant = 'place' | 'strip' | 'window2' | 'window3' | 'window4';

// Wie viele Zeilen der Ausschnitt zeigt und wie viele davon über der eigenen stehen
const WINDOWS = {
  window2: { count: 4, above: 1 },
  window3: { count: 7, above: 2 },
  window4: { count: 10, above: 4 },
} as const;

// Nicht gezeichnete Größen fallen auf die nächste Fassung zurück: schmal ist immer der Platz
function pickVariant({ w, rows }: WidgetLayout): Variant {
  if (rows === 1) return 'strip';
  if (w === 'narrow') return 'place';
  if (rows === 2) return w === 'wide' ? 'window2' : 'place';
  if (rows === 3) return 'window3';

  return 'window4';
}

/** Der Link zur Liga in der App, mit allem, was die Seite zum Laden braucht. */
function getLeagueLink(scheme: string, team: TableTeamRef) {
  const query = [
    `association=${encodeURIComponent(team.association)}`,
    `season=${encodeURIComponent(team.season)}`,
    `leagueSlug=${encodeURIComponent(team.leagueSlug)}`,
    team.leagueName ? `title=${encodeURIComponent(team.leagueName)}` : '',
  ]
    .filter(Boolean)
    .join('&');

  return appLink(scheme, `league/${encodeURIComponent(team.groupId)}?${query}`);
}

/** Der Ausschnitt um die eigene Zeile. Ohne eigene Zeile die obersten Zeilen. */
export function getTableWindow(rows: WidgetTableRow[], ownIndex: number, count: number, above: number) {
  if (rows.length <= count) return { start: 0, rows };

  const wanted = ownIndex < 0 ? 0 : ownIndex - above;
  const start = Math.min(Math.max(0, wanted), rows.length - count);

  return { start, rows: rows.slice(start, start + count) };
}

/** Die erste Zahl eines Punktestands "12:6", sonst null. */
function ownPoints(row: WidgetTableRow | undefined) {
  const value = Number.parseInt(row?.points ?? '', 10);

  return Number.isFinite(value) ? value : null;
}

/** "2 hinter Platz 2", "3 vor Platz 4", "Punktgleich mit Platz 2" oder die Zahl der Spiele. */
function getGapText(env: WidgetEnv, table: WidgetTable) {
  const { t } = env;
  const own = table.rows[table.ownIndex];
  const mine = ownPoints(own);
  const other = table.ownIndex > 0 ? table.rows[table.ownIndex - 1] : table.rows[table.ownIndex + 1];
  const theirs = ownPoints(other);

  if (own && other && mine !== null && theirs !== null) {
    const diff = table.ownIndex > 0 ? theirs - mine : mine - theirs;

    if (diff > 0) return t(table.ownIndex > 0 ? 'widget.tableBehind' : 'widget.tableAhead', { n: diff, rank: other.position });

    return t('widget.tableLevel', { rank: other.position });
  }

  return own?.matches ? t('widget.tableGames', { n: own.matches }) : '';
}

function Message({ env, s, layout, text, hint, click }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; text: string; hint: string; click: WidgetClick }) {
  const { t } = env;

  if (layout.rows === 1) {
    return (
      <Frame surface={s} oneRow justify="center" click={click}>
        <Label s={s} text={t('widget.table')} />
        <Title s={s} text={text} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} justify="space-between" click={click}>
      <Label s={s} text={t('widget.table')} />
      <Txt text={text} size={FONT.title} weight="600" color={s.text} lines={3} />
      <Meta s={s} text={hint} lines={3} />
    </Frame>
  );
}

function PlaceView({ env, s, table, team }: { env: WidgetEnv; s: Surface; table: WidgetTable; team: TableTeamRef }) {
  const { t } = env;
  const own = table.rows[table.ownIndex];

  return (
    <Frame surface={s} justify="space-between" click={getLeagueLink(env.snapshot.scheme, team)}>
      <Label s={s} text={table.leagueName || team.leagueName} />
      <Col gap={2}>
        <Row gap={4} align="flex-end">
          <Txt text={own ? t('widget.tablePlaceNumber', { n: own.position }) : '-'} size={FONT.num1} weight="700" color={s.text} />
          <Meta s={s} text={t('widget.tablePlace')} />
        </Row>
        <Title s={s} text={getTeamShortName(own?.teamName ?? team.teamName)} />
      </Col>
      <Row width="match_parent" justify="space-between">
        <BigNumber s={s} text={own?.points ?? ''} size={FONT.num5} />
        <Grow>
          <Meta s={s} text={own ? getGapText(env, table) : ''} align="right" />
        </Grow>
      </Row>
    </Frame>
  );
}

function StripView({ env, s, layout, table, team }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; table: WidgetTable; team: TableTeamRef }) {
  const { t } = env;
  const own = table.rows[table.ownIndex];
  const wide = layout.w !== 'narrow';

  return (
    <Frame surface={s} oneRow dir="row" align="center" gap={12} click={getLeagueLink(env.snapshot.scheme, team)}>
      <Col width={44} align="center">
        <BigNumber s={s} text={own ? t('widget.tablePlaceNumber', { n: own.position }) : '-'} size={FONT.num3} />
        <Meta s={s} text={t('widget.tablePlace')} />
      </Col>
      <Grow>
        <Label s={s} text={table.leagueName || team.leagueName} />
        <Title s={s} text={own?.teamName ?? team.teamName} />
      </Grow>
      {wide && own ? (
        <Col align="flex-end">
          <BigNumber s={s} text={own.points ?? ''} size={FONT.num5} />
          <Meta s={s} text={own.matches ? t('widget.tableGames', { n: own.matches }) : ''} />
        </Col>
      ) : null}
    </Frame>
  );
}

/** Eine Zeile der Tabelle: Strich für Auf und Abstieg, Platz, Name, Spiele, Punkte. Die eigene ist hervorgehoben. */
function TableLine({ s, row, own, showGames }: { s: Surface; row: WidgetTableRow; own: boolean; showGames: boolean }) {
  const weight = own ? '700' : '400';
  const marker = row.state === 'promotion' ? s.up : row.state === 'relegation' ? s.down : null;

  return (
    <Row
      width="match_parent"
      gap={8}
      style={{
        paddingVertical: 3,
        paddingHorizontal: own ? 6 : 0,
        ...(own ? { backgroundColor: s.rowBg as never, borderRadius: 8 } : {}),
      }}
    >
      <Box width={3} height={16} style={marker ? { backgroundColor: marker as never, borderRadius: 2 } : {}} />
      <Box width={18}>
        <Txt text={row.position} size={13} weight={weight} color={own ? s.accentText : s.muted} align="right" />
      </Box>
      <Grow>
        <Txt text={row.teamName} size={13} weight={weight} color={own ? s.accentText : s.text} />
      </Grow>
      {showGames ? (
        <Box width={22}>
          <Txt text={row.matches ?? ''} size={12} color={s.muted} align="right" />
        </Box>
      ) : null}
      <Box width={40}>
        <Txt text={row.points ?? ''} size={13} weight={own ? '700' : '600'} color={s.text} align="right" />
      </Box>
    </Row>
  );
}

function TableHeader({ env, s, showGames }: { env: WidgetEnv; s: Surface; showGames: boolean }) {
  const { t } = env;

  return (
    <Row width="match_parent" gap={8}>
      <Box width={3} />
      <Box width={18}>
        <Txt text={t('widget.tableHeaderRank')} size={FONT.meta} color={s.muted} align="right" />
      </Box>
      <Grow>
        <Txt text={t('widget.tableHeaderTeam')} size={FONT.meta} color={s.muted} />
      </Grow>
      {showGames ? (
        <Box width={22}>
          <Txt text={t('widget.tableHeaderGames')} size={FONT.meta} color={s.muted} align="right" />
        </Box>
      ) : null}
      <Box width={40}>
        <Txt text={t('widget.tableHeaderPoints')} size={FONT.meta} color={s.muted} align="right" />
      </Box>
    </Row>
  );
}

function WindowView({
  env,
  s,
  layout,
  variant,
  table,
  team,
}: {
  env: WidgetEnv;
  s: Surface;
  layout: WidgetLayout;
  variant: 'window2' | 'window3' | 'window4';
  table: WidgetTable;
  team: TableTeamRef;
}) {
  const { count, above } = WINDOWS[variant];
  const window = getTableWindow(table.rows, table.ownIndex, count, above);
  // Das 4x2 Fenster hat keine Kopfzeile, ab 4x3 steht sie über den Zeilen
  const withHeader = variant !== 'window2';
  const showGames = layout.w !== 'narrow';
  const asOf = formatAsOf(env, table.fetchedAt) ?? '';

  return (
    <Frame surface={s} gap={variant === 'window2' ? 4 : 3} justify="flex-start" click={getLeagueLink(env.snapshot.scheme, team)}>
      <Row width="match_parent" justify="space-between" style={{ marginBottom: variant === 'window2' ? 2 : 4 }}>
        <Grow>
          <Label s={s} text={table.leagueName || team.leagueName} />
        </Grow>
        <Meta s={s} text={asOf} />
      </Row>
      {withHeader ? <TableHeader env={env} s={s} showGames={showGames} /> : null}
      {window.rows.map((row, index) => (
        <TableLine key={`${window.start + index}`} s={s} row={row} own={window.start + index === table.ownIndex} showGames={showGames} />
      ))}
    </Frame>
  );
}

export function TableWidget({ env, dark, width, height }: Props) {
  const { t, tableTeam, table } = env;
  const s = getSurface('neutral', dark, env.accent, env.foreground);
  const layout = getWidgetLayout(width, height);

  // Noch keine Mannschaft gewählt (zum Beispiel nach dem Hinzufügen ohne Einstellung)
  if (!tableTeam) return <Message env={env} s={s} layout={layout} text={t('widget.tableNone')} hint={t('widget.tableNoneHint')} click="app" />;

  const link = getLeagueLink(env.snapshot.scheme, tableTeam);

  // Mannschaft gewählt, aber die Tabelle fehlt noch (Hintergrundtask kommt gleich)
  if (!table || table.rows.length === 0) {
    return <Message env={env} s={s} layout={layout} text={t('widget.tableNotLoaded')} hint={t('widget.tableNotLoadedHint')} click={link} />;
  }

  const variant = pickVariant(layout);

  if (variant === 'place') return <PlaceView env={env} s={s} table={table} team={tableTeam} />;
  if (variant === 'strip') return <StripView env={env} s={s} layout={layout} table={table} team={tableTeam} />;

  return <WindowView env={env} s={s} layout={layout} variant={variant} table={table} team={tableTeam} />;
}
