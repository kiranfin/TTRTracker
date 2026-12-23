'use no memo';

import { formatAsOf, getDateParts } from '../env';
import { getNextMatchStartMs } from '../snapshot';
import { DESIGN_HEIGHT } from '../ui/layout';
import { appLink, BigNumber, Box, Col, DateTile, Divider, Frame, Grow, Label, Meta, Pill, Row, Title, Txt } from '../ui/parts';
import { FONT } from '../ui/theme';
import { type MatchContext, getTeams } from './context';

/** Soon or running, not followed yet: button "Follow live". Null when this size has no such variant. */
export function renderFollow(ctx: MatchContext) {
  const { s, height, t, match, canFollow, running, narrow, oneRow, vsTitle, tag, until, whenShort, tile, click, liveTag, followButton, teamRow } = ctx;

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
            {running ? liveTag : <Meta s={s} text={[until, tag].filter(Boolean).join(' · ') || whenShort} />}
            <Title s={s} text={vsTitle} />
          </Col>
        </Grow>
        {followButton(true)}
      </Frame>
    );
  }

  return null;
}

/** Planned: the date and the opponent, in the variant of the widget size. */
export function renderPlanned(ctx: MatchContext) {
  const { env, s, height, t, snapshot, match, more, running, narrow, oneRow, wideList, opponent, vsTitle, tag, parts, time, until, whenShort, tile, click, liveTag, teamRow } = ctx;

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
            {running ? liveTag : <Meta s={s} text={[time, tag].filter(Boolean).join(' · ') || whenShort} />}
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

  // 4x2 (and 3x2): both teams with abbreviation and place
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
