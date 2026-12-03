'use no memo';

import { getTeamInitials } from '@/src/utils/initials';
import {
  formatAsOf,
  formatClockTime,
  formatUntil,
  getDateParts,
  getDayKind,
  getNextMatchView,
  type NextMatchView,
  type WidgetEnv,
} from './env';
import { getNextMatchStartMs, type WidgetNextMatch } from './snapshot';
import { DESIGN_HEIGHT, getWidgetLayout, type WidgetLayout } from './ui/layout';
import {
  appLink,
  BigNumber,
  Box,
  Button,
  Col,
  Crest,
  DateTile,
  Divider,
  Frame,
  Grow,
  Label,
  LiveTag,
  Meta,
  Pill,
  Row,
  Segments,
  TableRowView,
  Title,
  Txt,
  type WidgetClick,
} from './ui/parts';
import { FONT, PAD_H, PAD_H_ONE_ROW, getSurface, type Surface } from './ui/theme';

// Das Widget "Nächstes Spiel" nach dem Board "NextMatch" im Design Canvas: neutrale Fläche (hell oder dunkel wie das
// System), geplant, bald (mit Knopf), live verfolgt (Anzeigetafel), beendet und die leeren Zustände.
// Reine Funktion der Daten (kein Hook, deshalb "use no memo").

type Props = {
  env: WidgetEnv;
  dark: boolean;
  width: number;
  height: number;
};

type Live = Extract<NextMatchView, { match: WidgetNextMatch }>;

// Die Zeilen eines Mannschaftspaars, der Verein zuerst, wenn bekannt
function getTeams(match: WidgetNextMatch) {
  const home = { name: match.home, short: match.homeShort ?? match.home, rank: match.homeRank };
  const away = { name: match.away, short: match.awayShort ?? match.away, rank: match.awayRank };

  return match.isHome === false ? [away, home] : [home, away];
}

function MessageView({ env, s, layout, view }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; view: Exclude<NextMatchView, { match: WidgetNextMatch }> }) {
  const { t, snapshot } = env;
  const text = view.kind === 'noClub' ? t('widget.noClub') : view.kind === 'none' ? t('widget.noMatch') : t('widget.notLoaded');
  // Ohne Verein führt der Tipp zur Suche, sonst in die App
  const click: WidgetClick = view.kind === 'noClub' ? appLink(snapshot.scheme, 'search') : 'app';

  if (layout.rows > 1 && view.kind === 'notLoaded') {
    return (
      <Frame surface={s} justify="space-between" click={click}>
        <Label s={s} text={t('widget.nextMatch')} />
        <Title s={s} text={text} lines={2} size={FONT.num5} />
        <Meta s={s} text={t('widget.notLoadedMeta')} />
      </Frame>
    );
  }

  return (
    <Frame surface={s} oneRow={layout.rows === 1} justify="center" click={click}>
      <Label s={s} text={t('widget.nextMatch')} />
      <Title s={s} text={text} lines={2} />
    </Frame>
  );
}

export function NextMatchWidget({ env, dark, width, height }: Props) {
  const s = getSurface('neutral', dark, env.accent, env.foreground);
  const layout = getWidgetLayout(width, height);
  const view = getNextMatchView(env);

  if (view.kind !== 'live' && view.kind !== 'scheduled') return <MessageView env={env} s={s} layout={layout} view={view} />;

  return <MatchView env={env} s={s} layout={layout} width={width} height={height} view={view} />;
}

function MatchView({ env, s, layout, width, height, view }: { env: WidgetEnv; s: Surface; layout: WidgetLayout; width: number; height: number; view: Live }) {
  const { t, snapshot } = env;
  const { match, startMs, score, scoreAt, finished, canFollow, more, test } = view;
  const running = view.kind === 'live';
  const narrow = layout.w === 'narrow';
  const oneRow = layout.rows === 1;
  const wideList = layout.w === 'wide' && layout.rows >= 3;

  const opponent = match.isHome === true ? match.away : match.isHome === false ? match.home : null;
  const vsTitle = opponent ? t('widget.vs', { team: opponent }) : t('widget.versus', { home: match.home, away: match.away });
  const tag = match.isHome === undefined ? null : match.isHome ? t('widget.home') : t('widget.away');
  const parts = startMs === null ? null : getDateParts(env, startMs);
  const dayKind = startMs === null ? 'later' : getDayKind(env, startMs);
  const time = match.time ?? '';
  const until = startMs === null ? '' : formatUntil(env, startMs);
  const todayText = t('widget.today', { time: '' }).trim();

  // "Heute 18:30", "Morgen 18:30" oder "Sa 18:30"
  const whenShort =
    dayKind === 'today' ? t('widget.today', { time }).trim() : dayKind === 'tomorrow' ? t('widget.tomorrow', { time }).trim() : [parts?.weekday, time].filter(Boolean).join(' ');

  const tile = parts
    ? dayKind === 'today'
      ? { top: todayText, big: time ? time.slice(0, 2) : parts.day, bottom: time ? `:${time.slice(3, 5)}` : undefined }
      : { top: parts.weekday, big: parts.day, bottom: parts.month }
    : null;

  // Die Simulation hat keinen Spielbericht, der Tipp führt zu den Einstellungen (dort steht "Live testen")
  const matchUri = test
    ? appLink(snapshot.scheme, 'settings')
    : match.meetingId
      ? appLink(snapshot.scheme, `match/${encodeURIComponent(match.meetingId)}`)
      : null;
  const click: WidgetClick = matchUri ?? 'app';
  const followUri = matchUri && !test ? `${matchUri.uri}?follow=1` : null;

  const innerWidth = Math.max(0, width - (oneRow ? PAD_H_ONE_ROW : PAD_H) * 2);
  const clock = scoreAt ? formatClockTime(scoreAt) : '';
  const states = match.games ?? [];
  const played = states.filter((state) => state !== 'open').length;

  // Die Balken je Spiel, nur wenn der Stand sie kennt
  const segments = states.length > 0 ? <Segments s={s} states={states} /> : null;

  // Vorderseite: ein "Läuft gerade" statt der Zeit, wenn das Spiel schon begonnen hat
  const liveTag = <LiveTag s={s} text={t('widget.live')} />;

  const followButton = (short: boolean) =>
    followUri ? <Button s={s} text={short ? t('widget.followShort') : t('liveFollow.start')} uri={followUri} /> : null;

  const teamRow = (team: { name: string; rank?: number }, showRank: boolean) => (
    <Row key={team.name} width="match_parent" gap={8}>
      <Crest s={s} initials={getTeamInitials(team.name)} />
      <Grow>
        <Title s={s} text={team.name} />
      </Grow>
      {showRank && team.rank ? <Meta s={s} text={t('widget.rank', { n: team.rank })} /> : null}
    </Row>
  );

  // Anzeigetafel: Wappen und Kurzname rechts und links, der Stand in der Mitte
  const sideWidth = Math.max(56, Math.min(92, Math.round((innerWidth - 110) / 2)));
  // Auf einem mittleren Widget ist für die Namen kein Platz, dann bleibt das Wappen allein
  const showNames = sideWidth >= 70;
  const side = (name: string, short: string) => (
    <Col width={sideWidth} align="center" gap={4}>
      <Crest s={s} initials={getTeamInitials(name)} />
      {showNames ? <Meta s={s} text={short} lines={2} align="center" /> : null}
    </Col>
  );
  const scoreboard = (
    <Row width="match_parent" justify="space-between">
      {side(match.home, match.homeShort ?? match.home)}
      <BigNumber s={s} text={score ?? ''} size={FONT.num1} />
      {side(match.away, match.awayShort ?? match.away)}
    </Row>
  );

  // Ein beendetes Spiel: "Beendet · Sieg"
  const outcomeText =
    match.outcome === 'win'
      ? t('widget.finishedWin')
      : match.outcome === 'loss'
        ? t('widget.finishedLoss')
        : match.outcome === 'draw'
          ? t('widget.finishedDraw')
          : t('widget.finished');
  const boardHead = (withLeague: boolean) =>
    finished ? (
      <Label s={s} text={test ? `${outcomeText} · ${t('widget.test')}` : outcomeText} />
    ) : test ? (
      <LiveTag s={s} text={t('widget.liveTest')} />
    ) : (
      <LiveTag s={s} text={withLeague && match.league ? `${t('widget.liveShort')} · ${match.league}` : t('widget.liveShort')} />
    );

  // ---- Anzeigetafel: live verfolgt oder beendet ----
  if (score !== undefined) {
    const progress = finished
      ? [t('widget.vs', { team: opponent ?? match.away }), clock].filter(Boolean).join(' · ')
      : [states.length > 0 ? t('widget.gamesOf', { played, total: states.length }) : '', clock].filter(Boolean).join(' · ');
    const stamp = finished ? t('widget.finalAt', { time: clock }) : (formatAsOf(env, scoreAt) ?? '');

    if (oneRow && narrow) {
      return (
        <Frame surface={s} oneRow dir="row" align="center" gap={8} click={click}>
          <Grow>
            <Col gap={4}>
              {boardHead(false)}
              <Meta s={s} text={finished ? t('widget.finalAt', { time: clock }) : match.currentGame ? t('widget.gameN', { n: match.currentGame.n }) : stamp} />
            </Col>
          </Grow>
          <BigNumber s={s} text={score} size={FONT.num3} />
        </Frame>
      );
    }

    if (oneRow) {
      return (
        <Frame surface={s} oneRow justify="center" gap={8} click={click}>
          <Row width="match_parent" gap={8}>
            <Grow>
              <Col>
                {boardHead(false)}
                <Meta s={s} text={progress || stamp} />
              </Col>
            </Grow>
            <BigNumber s={s} text={score} size={FONT.num3} />
          </Row>
          {segments}
        </Frame>
      );
    }

    if (narrow) {
      return (
        <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
          <Row width="match_parent" gap={8}>
            <Grow>{boardHead(false)}</Grow>
            {finished ? null : <Meta s={s} text={clock} />}
          </Row>
          <Col gap={2}>
            <BigNumber s={s} text={score} size={FONT.num1} />
            <Meta s={s} text={t('widget.vs', { team: opponent ?? match.away })} />
          </Col>
          {finished || states.length === 0 ? <Meta s={s} text={stamp} /> : segments}
        </Frame>
      );
    }

    const head = (
      <Row width="match_parent" gap={8}>
        <Grow>{boardHead(true)}</Grow>
        <Meta s={s} text={stamp} />
      </Row>
    );

    // 4x3: dazu die letzten drei entschiedenen Einzel (nur beim Live Stand, beendet bleibt es bei der 4x2 Fassung)
    if (wideList && !finished && (match.lastGames?.length ?? 0) > 0) {
      return (
        <Frame surface={s} gap={10} click={click}>
          {head}
          {scoreboard}
          {segments}
          <Divider s={s} />
          <Col width="match_parent">
            {(match.lastGames ?? []).map((game) => (
              <TableRowView
                key={game.n}
                s={s}
                pos={String(game.n)}
                name={t('widget.versus', { home: game.own, away: game.other })}
                value={game.result ?? ''}
                tone={game.won === undefined ? 'plain' : game.won ? 'up' : 'down'}
              />
            ))}
          </Col>
        </Frame>
      );
    }

    const running4x2 = match.currentGame
      ? t('widget.gameRunning', { n: match.currentGame.n, names: t('widget.versus', { home: match.currentGame.own, away: match.currentGame.other }) })
      : null;

    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        {head}
        {scoreboard}
        <Col gap={6} width="match_parent">
          {segments}
          {running4x2 && !finished ? <Meta s={s} text={running4x2} /> : null}
        </Col>
      </Frame>
    );
  }

  // ---- Bald oder läuft, noch nicht verfolgt: Knopf "Live verfolgen" ----
  if (canFollow && !oneRow) {
    if (narrow) {
      return (
        <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
          {running ? liveTag : <Label s={s} text={whenShort} />}
          <Title s={s} text={vsTitle} lines={2} />
          {followButton(false)}
        </Frame>
      );
    }

    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Row width="match_parent" gap={8}>
          <Grow>{running ? liveTag : <Label s={s} text={whenShort} />}</Grow>
          {followButton(false)}
        </Row>
        <Col gap={8} width="match_parent">
          {getTeams(match).map((team) => teamRow(team, false))}
        </Col>
        <Meta s={s} text={[running ? t('widget.scoreOnlyFollowing') : '', match.league ?? ''].filter(Boolean).join(' · ')} />
      </Frame>
    );
  }

  if (canFollow && oneRow && !narrow) {
    return (
      <Frame surface={s} oneRow dir="row" align="center" gap={12} click={click}>
        {tile ? <DateTile s={s} top={tile.top} big={tile.big} bottom={tile.bottom} /> : null}
        <Grow>
          <Col>
            {running ? liveTag : <Label s={s} text={[until, tag].filter(Boolean).join(' · ') || whenShort} />}
            <Title s={s} text={vsTitle} />
          </Col>
        </Grow>
        {followButton(true)}
      </Frame>
    );
  }

  // ---- Geplant ----
  if (oneRow && narrow) {
    return (
      <Frame surface={s} oneRow justify="space-between" click={click}>
        {running ? liveTag : <Label s={s} text={whenShort} />}
        <Title s={s} text={opponent ?? vsTitle} />
        <Meta s={s} text={tag ?? ''} />
      </Frame>
    );
  }

  if (oneRow) {
    return (
      <Frame surface={s} oneRow dir="row" align="center" gap={12} click={click}>
        {tile ? <DateTile s={s} top={tile.top} big={tile.big} bottom={tile.bottom} /> : null}
        <Grow>
          <Col>
            {running ? liveTag : <Label s={s} text={[time, tag].filter(Boolean).join(' · ') || whenShort} />}
            <Title s={s} text={vsTitle} />
          </Col>
        </Grow>
        {until ? <Meta s={s} text={until} /> : null}
      </Frame>
    );
  }

  if (narrow) {
    return (
      <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
        <Label s={s} text={t('widget.nextMatch')} />
        <Col>
          <BigNumber s={s} text={time || (parts?.day ?? '–')} size={FONT.num2} />
          <Meta s={s} text={parts?.label ?? ''} />
        </Col>
        <Col gap={4}>
          <Meta s={s} text={t('widget.against')} />
          <Title s={s} text={opponent ?? vsTitle} lines={opponent ? 1 : 2} />
          {tag ? <Pill s={s} text={tag} /> : null}
        </Col>
      </Frame>
    );
  }

  if (wideList) {
    const own = getTeams(match);
    const ranks = match.homeRank && match.awayRank ? t('widget.rankVs', { own: own[0].rank ?? '', other: own[1].rank ?? '' }) : '';
    const detail = [time, tag, ranks].filter(Boolean).join(' · ');
    const asOf = formatAsOf(env, snapshot.matchAt) ?? '';

    return (
      <Frame surface={s} gap={12} click={click}>
        <Label s={s} text={t('widget.nextMatches')} />
        <Row width="match_parent" gap={12}>
          {tile ? <DateTile s={s} top={tile.top} big={tile.big} bottom={tile.bottom} /> : null}
          <Grow>
            <Col gap={2}>
              <Title s={s} text={vsTitle} />
              <Meta s={s} text={detail} />
            </Col>
          </Grow>
        </Row>
        {more.length > 0 ? <Divider s={s} /> : null}
        {more.map((next, index) => {
          const nextStart = getNextMatchStartMs(next);
          const nextOpponent = next.isHome === true ? next.away : next.isHome === false ? next.home : t('widget.versus', { home: next.home, away: next.away });
          const nextTag = next.isHome === undefined ? '' : next.isHome ? t('widget.home') : t('widget.away');
          const nextUri = next.meetingId ? appLink(snapshot.scheme, `match/${encodeURIComponent(next.meetingId)}`) : undefined;

          return (
            <Row key={`${next.meetingId ?? next.date}-${index}`} width="match_parent" gap={8} click={nextUri}>
              <Box width={74}>
                <Meta s={s} text={nextStart === null ? '' : getDateParts(env, nextStart).label} />
              </Box>
              <Grow>
                <Txt text={nextOpponent} size={13} weight="600" color={s.text} />
              </Grow>
              <Meta s={s} text={nextTag} />
            </Row>
          );
        })}
        <Box flex={1} />
        <Meta s={s} text={t('widget.allTeams', { asOf })} />
      </Frame>
    );
  }

  // 4x2 (und 3x2): beide Mannschaften mit Kürzel und Platz
  return (
    <Frame surface={s} justify="space-between" click={click} height={height} designHeight={DESIGN_HEIGHT[2]}>
      <Row width="match_parent" gap={8}>
        <Grow>
          <Label s={s} text={t('widget.nextMatch')} />
        </Grow>
        {until ? <Pill s={s} text={until} /> : null}
      </Row>
      <Col gap={8} width="match_parent">
        {getTeams(match).map((team) => teamRow(team, true))}
      </Col>
      <Row width="match_parent" gap={8}>
        <Grow>
          <Meta s={s} text={[parts?.label, time, match.venue].filter(Boolean).join(' · ')} />
        </Grow>
        {tag ? <Pill s={s} text={tag} /> : null}
      </Row>
    </Frame>
  );
}
