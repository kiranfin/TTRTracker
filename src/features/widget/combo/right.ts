import { formatAsOf, formatClockTime, formatWhenShort, getDateParts, getNextMatchView, type WidgetEnv } from '../env';
import { appLink, type WidgetClick } from '../ui/parts';

// What the match half shows
export type Right = {
  // Tap on the match half
  click: WidgetClick;
  // No match to show: message instead of a match
  message: boolean;
  // The live score (followed) or final score
  score?: string;
  finished: boolean;
  games: ('won' | 'lost' | 'open')[];
  // "against SV Musterstadt" or the message
  title: string;
  // "Sa 06.12. · 18:30"
  dateLine: string;
  // "Sa 18:30"
  when: string;
  // "Heim · Platz 3 gegen 5"
  detail: string;
  // "Home", empty if unclear
  tag: string;
  followUri: string | null;
  canFollow: boolean;
  outcome: string;
  stamp: string;
};

/** What the match half of the combo widget shows, from the next match view. */
export function describeRight(env: WidgetEnv): Right {
  const { snapshot, t } = env;
  const view = getNextMatchView(env, { withTest: false });

  if (view.kind !== 'live' && view.kind !== 'scheduled') {
    const title = view.kind === 'noClub' ? t('widget.noClub') : view.kind === 'none' ? t('widget.noMatch') : t('widget.notLoaded');

    return {
      click: view.kind === 'noClub' ? appLink(snapshot.scheme, 'search') : 'app',
      message: true,
      finished: false,
      games: [],
      title,
      dateLine: '',
      when: '',
      detail: '',
      tag: '',
      followUri: null,
      canFollow: false,
      outcome: '',
      stamp: '',
    };
  }

  const { match, startMs, score, scoreAt, finished, canFollow } = view;
  const opponent = match.isHome === true ? match.away : match.isHome === false ? match.home : null;
  const tag = match.isHome === undefined ? '' : match.isHome ? t('widget.home') : t('widget.away');
  const time = match.time ?? '';
  const parts = startMs === null ? null : getDateParts(env, startMs);
  // The places from the view of the own team: own first
  const ownRank = match.isHome === false ? match.awayRank : match.homeRank;
  const otherRank = match.isHome === false ? match.homeRank : match.awayRank;
  const ranks = ownRank && otherRank ? t('widget.rankVs', { own: ownRank, other: otherRank }) : '';
  const matchUri = match.meetingId ? appLink(snapshot.scheme, `match/${encodeURIComponent(match.meetingId)}`) : null;
  const clock = scoreAt ? formatClockTime(scoreAt) : '';

  const outcome =
    match.outcome === 'win'
      ? t('widget.finishedWin')
      : match.outcome === 'loss'
        ? t('widget.finishedLoss')
        : match.outcome === 'draw'
          ? t('widget.finishedDraw')
          : t('widget.finished');

  return {
    click: matchUri ?? 'app',
    message: false,
    score,
    finished,
    games: match.games ?? [],
    title: opponent ? t('widget.vs', { team: opponent }) : t('widget.versus', { home: match.home, away: match.away }),
    dateLine: [parts?.label, time].filter(Boolean).join(' · '),
    when: formatWhenShort(env, startMs, time),
    detail: [tag, ranks].filter(Boolean).join(' · '),
    tag,
    followUri: matchUri ? `${matchUri.uri}?follow=1` : null,
    canFollow,
    outcome,
    stamp: finished ? t('widget.finalAt', { time: clock }) : (formatAsOf(env, scoreAt) ?? ''),
  };
}
