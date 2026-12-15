import { ttApi } from '@/src/api/tttracker';
import { isSimId, SIM_AWAY_TEAM, SIM_HOME_TEAM } from '@/src/features/live-follow/simulator';
import type { HomeClubMatch } from '@/src/features/home/types';
import { getNotificationSettings } from '@/src/storage/notifications';
import type { MeClub } from '@/src/storage/meClub';
import type { ClubTeam, NormalizedPlayerTtrHistory } from '@/src/types/tttracker';
import { getCurrentSeason } from '@/src/utils/dates';
import { normalizeTable, normalizeTeams } from '@/src/utils/normalizers';
import { publishWidgetData } from './index';
import {
  buildMePatch,
  getNextMatchEndMs,
  LIVE_MATCH_KEYS,
  pickNextMatches,
  readWidgetSnapshot,
  type WidgetGameLine,
  type WidgetGameState,
  type WidgetNextMatch,
  type WidgetSnapshot,
} from './snapshot';

// This many next matches the state holds (the large widget shows one big and three as a list)
const NEXT_MATCH_COUNT = 4;

// The places where the app reports values for the widgets. All without an own fetch: they pass on what the
// home screen, the checks and the background task loaded anyway.

// No player chosen: the values of the player disappear from the widget.
const CLEARED_ME: Partial<WidgetSnapshot> = {
  nuid: undefined,
  name: undefined,
  ttr: undefined,
  qttr: undefined,
  maxTtr: undefined,
  winRate: undefined,
  delta30: undefined,
  season: undefined,
  series: [],
  recent: [],
  source: undefined,
  needsLogin: false,
  meAt: undefined,
};

/** Values of the player. `asOf` is the time of the state, so with a stored state not now. */
export function publishMe(
  history: NormalizedPlayerTtrHistory,
  apiData: Record<string, unknown> | null,
  options: { source: 'history' | 'public'; asOf?: number },
) {
  return publishWidgetData(buildMePatch(history, apiData, { source: options.source, asOf: options.asOf ?? Date.now() }));
}

/**
 * Only the public value (no connection to myTischtennis). If the widget already had values from the history,
 * they stay as the last state and the widget asks to reconnect myTischtennis. Otherwise it shows the public
 * value.
 */
export async function publishPublicRating(history: NormalizedPlayerTtrHistory, asOf?: number) {
  const current = await readWidgetSnapshot();

  if (current.source === 'history' && current.ttr !== undefined && current.nuid === history.nuid) {
    await publishNeedsLogin();

    return;
  }

  await publishMe(history, null, { source: 'public', asOf });
}

export function publishNoPlayer() {
  return publishWidgetData(CLEARED_ME);
}

/** The connection to myTischtennis has expired: the last values stay, the widget points that out. */
export function publishNeedsLogin() {
  return publishWidgetData({ needsLogin: true });
}

function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toRank(value: string | undefined) {
  const rank = Number.parseInt(value ?? '', 10);

  return Number.isFinite(rank) && rank > 0 ? rank : undefined;
}

/**
 * Table places without a fetch: the own one from the team list of the club (already there), the opponent's
 * only if their table is already on the device. What is missing stays out, the widget then omits the place.
 */
async function addRanks(list: WidgetNextMatch[], matches: HomeClubMatch[], club: Pick<MeClub, 'organization' | 'clubNumber'>) {
  let teams: ClubTeam[] = [];

  try {
    const response = await ttApi.peekClubTeams(club.organization, club.clubNumber);

    teams = response ? normalizeTeams(response) : [];
  } catch {
    return list;
  }

  if (teams.length === 0) return list;

  return Promise.all(
    list.map(async (item) => {
      const source = matches.find((match) => match.id === item.meetingId);

      if (!source) return item;

      const ownTeam = teams.find(
        (team) =>
          (team.teamId && (team.teamId === source.homeTeamId || team.teamId === source.awayTeamId)) ||
          normalizeName(team.teamName) === normalizeName(source.homeTeam) ||
          normalizeName(team.teamName) === normalizeName(source.awayTeam),
      );

      if (!ownTeam) return item;

      const ownIsHome = ownTeam.teamId
        ? ownTeam.teamId === source.homeTeamId
        : normalizeName(ownTeam.teamName) === normalizeName(source.homeTeam);
      const ownRank = toRank(ownTeam.tableRank);
      const otherTeamId = ownIsHome ? source.awayTeamId : source.homeTeamId;
      const otherName = ownIsHome ? source.awayTeam : source.homeTeam;
      let otherRank: number | undefined;

      if (ownTeam.association && ownTeam.groupId) {
        try {
          const table = await ttApi.peekLeagueTable(
            ownTeam.association,
            ownTeam.season || getCurrentSeason(),
            ownTeam.groupId,
            ownTeam.leagueSlug ?? 'x',
            'gesamt',
          );
          const row = table
            ? normalizeTable(table).find((entry) => (otherTeamId && entry.id === otherTeamId) || normalizeName(entry.teamName) === normalizeName(otherName))
            : undefined;

          otherRank = toRank(row?.position);
        } catch {
          // Without a stored table the place of the opponent stays out.
        }
      }

      return {
        ...item,
        homeRank: ownIsHome ? ownRank : otherRank,
        awayRank: ownIsHome ? otherRank : ownRank,
      };
    }),
  );
}

/** Next matches from the club schedule (takes the teams chosen in the settings into account). */
export async function publishNextMatch(matches: HomeClubMatch[], club: Pick<MeClub, 'organization' | 'clubNumber'> | null) {
  const settings = await getNotificationSettings();

  const picked = pickNextMatches(matches, settings.teamIds, club?.clubNumber, NEXT_MATCH_COUNT);
  const ranked = club ? await addRanks(picked, matches, club) : picked;

  await publishWidgetData((current) => {
    const previous = current.nextMatch;

    // The schedule does not know the live score: the same entry keeps it until the next fetch of following
    // comes.
    const list = ranked.map((item, index) => {
      if (index !== 0 || !previous?.meetingId || previous.meetingId !== item.meetingId || !previous.score) return item;

      const kept = Object.fromEntries(LIVE_MATCH_KEYS.filter((key) => previous[key] !== undefined).map((key) => [key, previous[key]]));

      return { ...item, ...kept, status: 'live' as const };
    });

    // A finished match stays in front until the next morning, even if the schedule no longer lists it as
    // upcoming.
    const keepFinished =
      previous?.finished &&
      previous.score !== undefined &&
      !list.some((item) => item.meetingId === previous.meetingId) &&
      (getNextMatchEndMs(previous) ?? 0) > Date.now();
    const result = keepFinished ? [previous, ...list].slice(0, NEXT_MATCH_COUNT) : list;

    return { hasClub: true, nextMatch: result[0] ?? null, nextMatches: result, matchAt: Date.now() };
  });
}

export type FollowScoreUpdate = {
  score?: string;
  at?: number;
  finished?: boolean;
  started?: boolean;
  // Segments, running match, last matches and outcome, from the state of the meeting
  games?: WidgetGameState[];
  currentGame?: WidgetGameLine;
  lastGames?: WidgetGameLine[];
  outcome?: 'win' | 'loss' | 'draw';
};

/**
 * Live score of the followed meeting into the "Next match" widget if it shows this meeting. `score` is "5:3",
 * undefined takes the score out again (following ended but not played to the end).
 */
export function publishFollowScore(meetingId: string, update: FollowScoreUpdate) {
  return publishWidgetData((current) => {
    // The simulation has its own entry and never touches the real next match.
    if (isSimId(meetingId)) {
      const sim = current.simMatch?.meetingId === meetingId ? current.simMatch : buildSimMatch(meetingId);
      const next = applyFollowScore(sim, update);

      // Without a score and without a final score there is nothing to show
      return next ? { simMatch: next.score === undefined ? undefined : next } : null;
    }

    const match = current.nextMatch;

    if (!match || match.meetingId !== meetingId) return null;

    const next = applyFollowScore(match, update);

    if (!next) return null;

    // The first entry of the list is the same as nextMatch and must stay the same.
    return {
      nextMatch: next,
      nextMatches: current.nextMatches ? [next, ...current.nextMatches.slice(1)] : current.nextMatches,
    };
  });
}

/** The entry with the new live score, null if nothing changes. */
function applyFollowScore(match: WidgetNextMatch, update: FollowScoreUpdate): WidgetNextMatch | null {
  if (update.score === undefined) {
    // A final score stays, even if following ends by itself afterwards.
    if (match.finished || (match.score === undefined && match.scoreAt === undefined)) return null;

    return {
      ...match,
      score: undefined,
      scoreAt: undefined,
      games: undefined,
      currentGame: undefined,
      lastGames: undefined,
      outcome: undefined,
    };
  }

  return {
    ...match,
    // Before the start the entry stays "planned", even if the report already says "0:0".
    status: update.started ? ('live' as const) : match.status,
    score: update.score,
    scoreAt: update.at,
    finished: update.finished ? true : undefined,
    games: update.games,
    currentGame: update.finished ? undefined : update.currentGame,
    lastGames: update.lastGames,
    outcome: update.finished ? update.outcome : undefined,
  };
}

/** The entry of the simulation: invented teams, the own side is the home team. */
function buildSimMatch(meetingId: string): WidgetNextMatch {
  return {
    meetingId,
    home: SIM_HOME_TEAM,
    away: SIM_AWAY_TEAM,
    homeShort: 'Test Heim',
    awayShort: 'Test Gast',
    isHome: true,
    status: 'scheduled',
  };
}

export function publishNoClub() {
  return publishWidgetData({ hasClub: false, nextMatch: null, nextMatches: undefined, matchAt: undefined });
}
