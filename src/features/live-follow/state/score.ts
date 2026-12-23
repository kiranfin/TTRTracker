import type { FollowNotificationState, FollowSegment } from '@/modules/live-follow';
import type { Translate } from '@/src/features/notifications/texts';
import type { WidgetGameLine } from '@/src/features/widget/snapshot';
import type { MeetingScore, MeetingScoreGame } from '@/src/types/tttracker';
import { isSimId } from '../simulator';
import type { Follow } from '../storage';

export type FollowMode = 'normal' | 'stale' | 'paused';

export type FollowStateContext = {
  t: Translate;
  now: number;
  // Accent color of the app as "#rrggbb"
  accentColor: string;
  deepLink: string;
  // Time of the displayed state (end of the last fetch), null without a state
  scoreAt: number | null;
  mode: FollowMode;
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** "20:46" in lokaler Zeit. */
export function formatClock(ms: number) {
  const date = new Date(ms);

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sets(game: MeetingScoreGame) {
  return (game.home ?? 0) + (game.guest ?? 0);
}

/** Is the match decided? */
function isPlayed(game: MeetingScoreGame) {
  return game.winner !== null;
}

/** Has the meeting already started (running, finished or has scores)? */
export function hasScoreStarted(score: MeetingScore) {
  return (
    score.live ||
    score.is_completed ||
    score.is_meeting_complete ||
    (score.matches_home ?? 0) + (score.matches_guest ?? 0) > 0 ||
    score.games.some((game) => isPlayed(game) || sets(game) > 0)
  );
}

/** "5:3" (matches of the meeting), empty as long as there is no score. */
export function getScorePair(score: MeetingScore) {
  return score.matches_home !== null && score.matches_guest !== null ? `${score.matches_home}:${score.matches_guest}` : '';
}

export function isFollowFinished(score: MeetingScore) {
  return Boolean(score.is_completed || score.is_meeting_complete);
}

/** Matches that are running (started, not decided). If there is none, the next open one. */
function currentGames(score: MeetingScore) {
  const indexed = score.games.map((game, index) => ({ game, index }));
  const running = indexed.filter(({ game }) => !isPlayed(game) && sets(game) > 0);

  if (running.length > 0) return running.slice(0, 2);

  const next = indexed.find(({ game }) => !isPlayed(game));

  return next ? [next] : [];
}

function segmentFor(game: MeetingScoreGame, ownSide: 'home' | 'guest'): FollowSegment {
  if (!game.winner) return 'open';

  return game.winner === ownSide ? 'won' : 'lost';
}

function names(players: string[]) {
  return players.join(' / ');
}

// Expanded: all running matches. If only one is running, plus the last decided one, if none is running, the
// last two.
const RECENT_WITH_ONE_RUNNING = 1;

const RECENT_WITHOUT_RUNNING = 2;

const RUNNING_SYMBOL = '▸';

const DONE_SYMBOL = '✓';

/**
 * Team without the club type abbreviation so the title with the score fits on one line: "VfL Gemmrigheim"
 * becomes "Gemmrigheim", "1. FC Köln II" becomes "Köln II". An abbreviation is a word with up to six
 * characters and at least two capital letters (VfL, TSG, SpVgg, DJK). At most two are dropped, and a name
 * always remains.
 */
export function shortTeamName(team: string) {
  let rest = team.trim();

  for (let round = 0; round < 2; round++) {
    const match = /^(?:\d+\.\s*)?(\S{2,6})\s+(?=\S)/.exec(rest);

    if (!match || (match[1].match(/[A-ZÄÖÜ]/g) ?? []).length < 2) break;

    const shorter = rest.slice(match[0].length);

    // "DJK II" stays, without a place name (lowercase) nothing would be recognizable anymore
    if (!/[a-zäöüß]/.test(shorter)) break;

    rest = shorter;
  }

  return rest || team;
}

/** What the meeting looks like for the widget: segments, running match, the last three decided ones, outcome. */
export function getFollowGameInfo(score: MeetingScore, ownSide: 'home' | 'guest' | null) {
  const own = ownSide ?? 'home';
  const other = own === 'home' ? 'guest' : 'home';

  const line = (game: MeetingScoreGame, index: number): WidgetGameLine => {
    const ownSets = own === 'home' ? game.home : game.guest;
    const otherSets = own === 'home' ? game.guest : game.home;

    return {
      n: index + 1,
      own: names(own === 'home' ? game.home_players : game.guest_players),
      other: names(other === 'home' ? game.home_players : game.guest_players),
      result: `${ownSets ?? 0}:${otherSets ?? 0}`,
      won: game.winner ? game.winner === own : undefined,
    };
  };

  const running = currentGames(score)[0];
  const decided = score.games
    .map((game, index) => ({ game, index }))
    .filter(({ game }) => isPlayed(game))
    .slice(-3)
    .reverse();

  const ownMatches = own === 'home' ? score.matches_home : score.matches_guest;
  const otherMatches = own === 'home' ? score.matches_guest : score.matches_home;
  let outcome: 'win' | 'loss' | 'draw' | undefined;

  if (ownMatches !== null && otherMatches !== null) {
    outcome = ownMatches > otherMatches ? 'win' : ownMatches < otherMatches ? 'loss' : 'draw';
  }

  return {
    games: score.games.map((game) => segmentFor(game, own)),
    // Only a really started match counts as "running"
    currentGame: running && sets(running.game) > 0 ? line(running.game, running.index) : undefined,
    lastGames: decided.map(({ game, index }) => line(game, index)),
    outcome,
  };
}

/** The notification for a score. Without a score (score null) the display "connecting". */
export function buildFollowState(follow: Follow, score: MeetingScore | null, ctx: FollowStateContext): FollowNotificationState {
  const { t, now } = ctx;
  const home = score?.team_home || follow.homeTeam;
  const away = score?.team_guest || follow.awayTeam;
  const ownSide = follow.ownSide ?? 'home';
  const games = score?.games ?? [];
  const total = games.length;
  const played = games.filter(isPlayed).length;
  const started = score ? hasScoreStarted(score) : false;
  const finished = score ? isFollowFinished(score) : false;
  const pair = score ? getScorePair(score) : '';
  const startMs = follow.startMs;

  // Running matches (started, not decided) and the most recently decided ones, newest first
  const indexed = games.map((game, index) => ({ game, index }));
  const running = started && !finished ? indexed.filter(({ game }) => !isPlayed(game) && sets(game) > 0) : [];
  const recentCount = running.length === 0 ? RECENT_WITHOUT_RUNNING : running.length === 1 ? RECENT_WITH_ONE_RUNNING : 0;
  const recent =
    started && !finished && recentCount > 0 ? indexed.filter(({ game }) => isPlayed(game)).slice(-recentCount).reverse() : [];

  // One row per match: icon, home player, bold the set score, guest player. Without names the number of the
  // match.
  const gameLine = (symbol: string, { game, index }: { game: MeetingScoreGame; index: number }) => {
    const homeNames = names(game.home_players);
    const awayNames = names(game.guest_players);
    const setsText = `${game.home ?? 0}:${game.guest ?? 0}`;

    return homeNames && awayNames
      ? `${symbol} ${homeNames}  ${setsText}  ${awayNames}`
      : `${symbol} ${t('liveFollow.gameLineShort', { n: index + 1, sets: setsText })}`;
  };

  const homeShort = shortTeamName(home);
  const awayShort = shortTeamName(away);

  // Title like a scoreboard: clubs left and right, the score in the middle. Before the start "A vs B".
  let headline = t('liveFollow.title', { home: homeShort, away: awayShort });
  let scoreText = '';

  if (pair && (started || finished)) {
    headline = t('liveFollow.scoreboard', { home: homeShort, away: awayShort, score: pair.replace(':', ' : ') });
  }

  if (!score) {
    scoreText = t('liveFollow.connecting');
  } else if (finished) {
    scoreText = t('liveFollow.finalScore');
  } else if (started) {
    // Second row, also collapsed and in the Now Bar: how many matches are running, how many are decided
    const runningCount = running.length;

    scoreText = [
      runningCount === 1 ? t('liveFollow.runningOne') : runningCount > 1 ? t('liveFollow.runningMany', { count: runningCount }) : '',
      total > 0 ? t('liveFollow.playedOf', { played, total }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  } else {
    scoreText = startMs !== null ? t('liveFollow.startsAt', { time: formatClock(startMs) }) : t('liveFollow.notStarted');
  }

  let shortText = '';

  if (started && pair) shortText = pair;
  else if (!started && startMs !== null) shortText = formatClock(startMs);

  let subText = '';

  if (score && !finished) {
    const time = formatClock(ctx.scoreAt ?? now);

    subText =
      ctx.mode === 'paused'
        ? t('liveFollow.paused', { time })
        : ctx.mode === 'stale'
          ? t('liveFollow.staleHint', { time })
          : t('liveFollow.updatedAt', { time });
  }

  const detail = [...running.map((entry) => gameLine(RUNNING_SYMBOL, entry)), ...recent.map((entry) => gameLine(DONE_SYMBOL, entry))];

  return {
    meetingId: follow.meetingId,
    // The simulation is marked as a test in the notification
    title: isSimId(follow.meetingId) ? `${t('liveFollow.testPrefix')}${headline}` : headline,
    scoreText,
    shortText,
    subText,
    detailText: detail.join('\n'),
    segments: games.map((game) => segmentFor(game, ownSide)),
    played,
    total,
    deepLink: ctx.deepLink,
    accentColor: ctx.accentColor,
    labels: {
      open: t('liveFollow.notifOpen'),
      stop: t('liveFollow.notifStop'),
      channel: t('liveFollow.channelName'),
      finishedChannel: t('notifications.channelMatches'),
    },
  };
}
