'use no memo';

import { getTeamInitials } from '@/src/utils/initials';
import { formatClockTime, formatUntil, getDateParts, getDayKind, type NextMatchView, type WidgetEnv } from '../env';
import { type WidgetNextMatch } from '../snapshot';
import { type WidgetLayout } from '../ui/layout';
import { appLink, BigNumber, Button, Col, Crest, Grow, Label, LiveTag, Meta, Row, Segments, Title, type WidgetClick } from '../ui/parts';
import { FONT, PAD_H, PAD_H_ONE_ROW, type Surface } from '../ui/theme';

export type Live = Extract<NextMatchView, { match: WidgetNextMatch }>;

type MatchViewInput = { env: WidgetEnv; s: Surface; layout: WidgetLayout; width: number; height: number; view: Live };

// The rows of a team pairing, the club first if known
export function getTeams(match: WidgetNextMatch) {
  const home = { name: match.home, short: match.homeShort ?? match.home, rank: match.homeRank };
  const away = { name: match.away, short: match.awayShort ?? match.away, rank: match.awayRank };

  return match.isHome === false ? [away, home] : [home, away];
}

/**
 * Everything the variants of the "Next match" widget share: dates, links and the small building blocks. Pure
 * function of the data (no hook).
 */
export function buildMatchContext({ env, s, layout, width, height, view }: MatchViewInput) {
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

  // "Today 18:30", "Tomorrow 18:30" or "Sat 18:30"
  const whenShort =
    dayKind === 'today' ? t('widget.today', { time }).trim() : dayKind === 'tomorrow' ? t('widget.tomorrow', { time }).trim() : [parts?.weekday, time].filter(Boolean).join(' ');

  const tile = parts
    ? dayKind === 'today'
      ? { top: todayText, big: time ? time.slice(0, 2) : parts.day, bottom: time ? `:${time.slice(3, 5)}` : undefined }
      : { top: parts.weekday, big: parts.day, bottom: parts.month }
    : null;

  // The simulation has no match report, the tap leads to the settings (where "Test live" is)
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

  // The bars per match, only if the score knows them
  const segments = states.length > 0 ? <Segments s={s} states={states} /> : null;

  // Front: a "Running now" instead of the time if the match has already begun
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

  // Scoreboard: crest and short name left and right, the score in the middle
  const sideWidth = Math.max(56, Math.min(92, Math.round((innerWidth - 110) / 2)));
  // On a medium widget there is no room for the names, then the crest stays alone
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

  // A finished match: "Finished · Win"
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

  return { env, s, width, height, t, snapshot, match, score, scoreAt, finished, canFollow, more, running, narrow, oneRow, wideList, opponent, vsTitle, tag, parts, time, until, whenShort, tile, click, clock, states, played, segments, liveTag, followButton, teamRow, scoreboard, boardHead };
}

export type MatchContext = ReturnType<typeof buildMatchContext>;
