'use no memo';

import { formatAsOf } from '../env';
import { DESIGN_HEIGHT } from '../ui/layout';
import { BigNumber, Col, Divider, Frame, Grow, Meta, Row, TableRowView } from '../ui/parts';
import { FONT } from '../ui/theme';
import { type MatchContext } from './context';

/** Scoreboard: followed live or finished. */
export function renderScoreboard(ctx: MatchContext & { score: string }) {
  const { env, s, height, t, match, score, scoreAt, finished, narrow, oneRow, wideList, opponent, click, clock, states, played, segments, scoreboard, boardHead } = ctx;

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

  // 4x3: plus the last three decided singles (only with the live score, finished stays at the 4x2 variant)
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
