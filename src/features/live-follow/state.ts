import type { FollowNotificationState, FollowSegment } from '@/modules/live-follow';
import type { Translate } from '@/src/features/notifications/texts';
import type { WidgetGameLine } from '@/src/features/widget/snapshot';
import type { MeetingScore, MeetingScoreGame } from '@/src/types/tttracker';
import { BEFORE_START_MS, deviceLivePollDelay, getPollWindowEnd } from '@/src/utils/liveMeetings';
import { isSimId, SIM_ERROR_DELAY_MS, SIM_GIVE_UP_EXTRA_MS, SIM_MIN_DELAY_MS } from './simulator';
import type { Follow } from './storage';

// Reine Funktionen: aus dem Spielstand des Backends wird die Benachrichtigung, und es wird entschieden, wann der
// nächste Abruf kommt und wann das Verfolgen endet. Keine Abrufe, kein React, damit der Headless Task sie nutzen kann.

const MINUTE_MS = 60 * 1000;
// Weit vor dem Beginn reicht es, ab und zu nachzusehen (verschoben, abgesagt).
const MIN_EARLY_POLL_MS = MINUTE_MS;
const MAX_EARLY_POLL_MS = 5 * MINUTE_MS;
// Nach Fehlern (Netz weg, Funkloch, myTischtennis hakt): 30 Sekunden, 1, dann 2 Minuten.
const ERROR_BACKOFF_MS = [30 * 1000, MINUTE_MS, 2 * MINUTE_MS];
// Danach bricht die Schleife einen Abruf ab (er hat zusätzlich ein natives Zeitlimit von 15 Sekunden).
export const FETCH_TIMEOUT_MS = 20 * 1000;
// So lange wartet der Task höchstens auf das Ende einer Pause, danach sieht er trotzdem nach.
export const MAX_PAUSE_WAIT_MS = 5 * MINUTE_MS;
// Eine Begegnung, die gerade erst verfolgt wird, gilt bei Abweichungen zwischen Liste und Dienst noch nicht als verwaist.
export const NEW_FOLLOW_GRACE_MS = 10 * 1000;

export type FollowMode = 'normal' | 'stale' | 'paused';

export type FollowStateContext = {
  t: Translate;
  now: number;
  // Akzentfarbe der App als "#rrggbb"
  accentColor: string;
  deepLink: string;
  // Zeitpunkt des angezeigten Stands (Ende des letzten Abrufs), null ohne Stand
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

/** Ist das Spiel entschieden? */
function isPlayed(game: MeetingScoreGame) {
  return game.winner !== null;
}

/** Hat die Begegnung schon begonnen (läuft, ist beendet oder hat Spielstände)? */
export function hasScoreStarted(score: MeetingScore) {
  return (
    score.live ||
    score.is_completed ||
    score.is_meeting_complete ||
    (score.matches_home ?? 0) + (score.matches_guest ?? 0) > 0 ||
    score.games.some((game) => isPlayed(game) || sets(game) > 0)
  );
}

/** "5:3" (Spiele der Begegnung), leer solange es keinen Stand gibt. */
export function getScorePair(score: MeetingScore) {
  return score.matches_home !== null && score.matches_guest !== null ? `${score.matches_home}:${score.matches_guest}` : '';
}

export function isFollowFinished(score: MeetingScore) {
  return Boolean(score.is_completed || score.is_meeting_complete);
}

/** Spiele, die gerade laufen (angefangen, nicht entschieden). Gibt es keins, das nächste offene. */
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

// Aufgeklappt: alle laufenden Spiele. Läuft nur eins, dazu das zuletzt entschiedene, läuft keins, die letzten zwei.
const RECENT_WITH_ONE_RUNNING = 1;
const RECENT_WITHOUT_RUNNING = 2;
const RUNNING_SYMBOL = '▸';
const DONE_SYMBOL = '✓';

/**
 * Mannschaft ohne Kürzel der Vereinsart, damit der Titel mit Stand in eine Zeile passt: "VfL Gemmrigheim" wird
 * "Gemmrigheim", "1. FC Köln II" wird "Köln II". Als Kürzel gilt ein Wort mit bis zu sechs Zeichen und mindestens
 * zwei Großbuchstaben (VfL, TSG, SpVgg, DJK). Höchstens zwei fallen weg, und es bleibt immer ein Name übrig.
 */
export function shortTeamName(team: string) {
  let rest = team.trim();

  for (let round = 0; round < 2; round++) {
    const match = /^(?:\d+\.\s*)?(\S{2,6})\s+(?=\S)/.exec(rest);

    if (!match || (match[1].match(/[A-ZÄÖÜ]/g) ?? []).length < 2) break;

    const shorter = rest.slice(match[0].length);

    // "DJK II" bleibt, ohne Ortsnamen (Kleinbuchstaben) wäre nichts mehr zu erkennen
    if (!/[a-zäöüß]/.test(shorter)) break;

    rest = shorter;
  }

  return rest || team;
}

/** Wie die Begegnung für das Widget aussieht: Segmente, laufendes Spiel, die letzten drei entschiedenen, Ausgang. */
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
    // Nur ein wirklich angefangenes Spiel zählt als "läuft"
    currentGame: running && sets(running.game) > 0 ? line(running.game, running.index) : undefined,
    lastGames: decided.map(({ game, index }) => line(game, index)),
    outcome,
  };
}

/** Wann das Verfolgen endet, ohne dass die Begegnung beendet wurde (nie angefangen oder viel zu lange her). */
export function shouldGiveUp(follow: Follow, score: MeetingScore | null, now: number) {
  // Die Simulation endet von selbst: erst lange nach dem erwarteten Ende gibt das Verfolgen auf.
  if (follow.sim) {
    return now > (follow.startMs ?? follow.startedAt) + follow.sim.total * follow.sim.gameMs + SIM_GIVE_UP_EXTRA_MS;
  }

  const started = score ? hasScoreStarted(score) : false;

  if (follow.startMs === null) {
    // Ohne bekannten Beginn zählt der Zeitpunkt, an dem das Verfolgen anfing.
    return now > getPollWindowEnd(follow.startedAt, started);
  }

  return now > getPollWindowEnd(follow.startMs, started);
}

/** Was den Takt der direkten Abrufe bestimmt: wie viele Begegnungen verfolgt werden und das Restkontingent. */
export type FollowPace = { follows: number; quotaRemaining: number | null };

/**
 * Wann der nächste Abruf sinnvoll ist. Weit vor dem Beginn selten, danach im Takt der direkten Abrufe
 * (deviceLivePollDelay), nach Fehlern mit wachsendem Abstand.
 */
export function nextFollowDelay(follow: Follow, score: MeetingScore | null, pace: FollowPace, now: number) {
  const started = score ? hasScoreStarted(score) : false;

  // Die Simulation fragt im Takt ihrer Spiele nach, vor dem Beginn so, dass der Abruf kurz nach dem Start kommt.
  if (follow.sim) {
    const base = Math.max(SIM_MIN_DELAY_MS, follow.sim.gameMs);

    return !started && follow.startMs !== null && follow.startMs > now ? Math.min(base, follow.startMs - now + 500) : base;
  }

  if (!started && follow.startMs !== null && now < follow.startMs - BEFORE_START_MS) {
    return Math.min(MAX_EARLY_POLL_MS, Math.max(MIN_EARLY_POLL_MS, follow.startMs - BEFORE_START_MS - now));
  }

  return deviceLivePollDelay(pace.follows, pace.quotaRemaining);
}

/** Abstand nach dem n. Fehler in Folge (1 = erster). Die Simulation versucht es schon nach 10 Sekunden wieder. */
export function errorBackoffDelay(failures: number, meetingId?: string) {
  if (isSimId(meetingId)) return SIM_ERROR_DELAY_MS;

  return ERROR_BACKOFF_MS[Math.min(Math.max(failures, 1), ERROR_BACKOFF_MS.length) - 1];
}

/** Die Benachrichtigung zu einem Stand. Ohne Stand (score null) die Anzeige "verbinde". */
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

  // Laufende Spiele (angefangen, nicht entschieden) und die zuletzt entschiedenen, neueste zuerst
  const indexed = games.map((game, index) => ({ game, index }));
  const running = started && !finished ? indexed.filter(({ game }) => !isPlayed(game) && sets(game) > 0) : [];
  const recentCount = running.length === 0 ? RECENT_WITHOUT_RUNNING : running.length === 1 ? RECENT_WITH_ONE_RUNNING : 0;
  const recent =
    started && !finished && recentCount > 0 ? indexed.filter(({ game }) => isPlayed(game)).slice(-recentCount).reverse() : [];

  // Eine Zeile pro Spiel: Symbol, Heimspieler, fett der Satzstand, Gastspieler. Ohne Namen die Nummer des Spiels.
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

  // Titel wie eine Anzeigetafel: Vereine links und rechts, der Stand in der Mitte. Vor dem Beginn "A gegen B".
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
    // Zweite Zeile, auch eingeklappt und in der Now Bar: wie viele Spiele laufen, wie viele entschieden sind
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
    // Die Simulation ist in der Benachrichtigung als Test markiert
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
