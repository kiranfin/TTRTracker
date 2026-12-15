import { ApiError } from '@/src/api/client';
import type { MeetingScore, MeetingScoreGame, MeetingScoreResponse } from '@/src/types/tttracker';
import { type SimOutcome, type Simulation, SIM_HOME_TEAM, SIM_AWAY_TEAM, readSimulation, readSimFault, SimMissingError, PAUSE_SECONDS, SIM_FAULT_MS, STALE_AGE_MS } from './storage';

// Small random generator with a fixed seed: the same simulation delivers the same matches at any time.
function mulberry32(seed: number) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

type PlannedGame = {
  homeWins: boolean;
  // Sets the loser of the match wins (0 to 2)
  loserSets: number;
};

// How many of the matches the home team wins when the outcome is given (with 16 matches: 9:7, 7:9 or 8:8)
function homeWinsFor(outcome: SimOutcome, total: number) {
  if (outcome === 'win') return Math.floor(total / 2) + 1;
  if (outcome === 'loss') return Math.floor(total / 2) - 1;
  if (outcome === 'draw') return total / 2;

  return null;
}

function planGames(sim: Simulation): PlannedGame[] {
  const next = mulberry32(sim.seed);
  const target = homeWinsFor(sim.outcome, sim.total);
  let wins: boolean[];

  if (target === null) {
    wins = Array.from({ length: sim.total }, () => next() < 0.5);
  } else {
    // Which matches the home team wins is shuffled so the score does not always develop the same way
    const order = Array.from({ length: sim.total }, (_, index) => index);

    for (let index = order.length - 1; index > 0; index -= 1) {
      const other = Math.floor(next() * (index + 1));

      [order[index], order[other]] = [order[other], order[index]];
    }

    wins = new Array<boolean>(sim.total).fill(false);
    order.slice(0, target).forEach((index) => {
      wins[index] = true;
    });
  }

  return wins.map((homeWins) => ({ homeWins, loserSets: Math.floor(next() * 3) }));
}

// Order of the sets of a match: "w" is won by the winner, "l" by the loser. The match always ends with a "w".
function setSequence(loserSets: number) {
  const length = 3 + loserSets;
  const sequence: ('w' | 'l')[] = [];
  let lost = 0;

  for (let index = 0; index < length; index += 1) {
    if (index % 2 === 1 && lost < loserSets) {
      sequence.push('l');
      lost += 1;
    } else {
      sequence.push('w');
    }
  }

  return sequence;
}

const HOME_PLAYERS = ['Test A', 'Test B', 'Test C', 'Test D', 'Test E', 'Test F'];

const AWAY_PLAYERS = ['Test G', 'Test H', 'Test I', 'Test J', 'Test K', 'Test L'];

const DOUBLES = 2;

function playersFor(index: number) {
  if (index < DOUBLES) {
    const first = index * 2;

    return {
      home: [HOME_PLAYERS[first % 6], HOME_PLAYERS[(first + 1) % 6]],
      away: [AWAY_PLAYERS[first % 6], AWAY_PLAYERS[(first + 1) % 6]],
    };
  }

  const single = index - DOUBLES;

  return { home: [HOME_PLAYERS[single % 6]], away: [AWAY_PLAYERS[(single + 1) % 6]] };
}

function buildGame(index: number, plan: PlannedGame, state: { kind: 'done' } | { kind: 'running'; progress: number } | { kind: 'open' }): MeetingScoreGame {
  const players = playersFor(index);
  const isDouble = index < DOUBLES;
  const base = {
    name: isDouble ? `Doppel ${index + 1}` : `Einzel ${index - DOUBLES + 1}`,
    type: isDouble ? 'double' : 'single',
    home_players: players.home,
    guest_players: players.away,
  };

  if (state.kind === 'open') return { ...base, home: null, guest: null, winner: null };

  const sequence = setSequence(plan.loserSets);
  // A running match has played at least one and at most all sets except the last
  const played = state.kind === 'done' ? sequence.length : 1 + Math.floor(state.progress * (sequence.length - 1));
  const taken = sequence.slice(0, played);
  const winnerSets = taken.filter((entry) => entry === 'w').length;
  const loserSets = taken.length - winnerSets;

  return {
    ...base,
    home: plan.homeWins ? winnerSets : loserSets,
    guest: plan.homeWins ? loserSets : winnerSets,
    winner: state.kind === 'done' ? (plan.homeWins ? 'home' : 'guest') : null,
  };
}

/**
 * The state of the simulation at a point in time, in the shape of the backend response. Computed purely from
 * the time.
 */
export function getSimScore(sim: Simulation, now: number): MeetingScoreResponse {
  const plan = planGames(sim);
  const elapsed = now - sim.startAt;
  const started = elapsed >= 0;
  const done = started ? Math.min(sim.total, Math.floor(elapsed / sim.gameMs)) : 0;
  const finished = done >= sim.total;
  const progress = started && !finished ? (elapsed - done * sim.gameMs) / sim.gameMs : 0;

  const games = plan.map((entry, index) =>
    buildGame(index, entry, index < done ? { kind: 'done' } : started && !finished && index === done ? { kind: 'running', progress } : { kind: 'open' }),
  );

  const matchesHome = games.filter((game) => game.winner === 'home').length;
  const matchesGuest = games.filter((game) => game.winner === 'guest').length;
  const setsHome = games.reduce((sum, game) => sum + (game.home ?? 0), 0);
  const setsGuest = games.reduce((sum, game) => sum + (game.guest ?? 0), 0);
  const startIso = new Date(sim.startAt).toISOString();

  const data: MeetingScore = {
    live: started && !finished,
    is_completed: finished,
    is_meeting_complete: finished,
    scheduled: startIso,
    start_date: startIso,
    team_home: SIM_HOME_TEAM,
    team_guest: SIM_AWAY_TEAM,
    team_home_id: null,
    team_guest_id: null,
    // Before the start there is no score yet, like the real report of a meeting without entries
    matches_home: started ? matchesHome : null,
    matches_guest: started ? matchesGuest : null,
    sets_home: started ? setsHome : null,
    sets_guest: started ? setsGuest : null,
    games,
    gamesTotal: games.length,
  };

  return { data, meta: { source: 'upstream', fetchedAt: new Date(now).toISOString(), cacheTtlMs: sim.gameMs } };
}

/** When the simulation is expected to end. */
export function getSimEndMs(sim: Simulation) {
  return sim.startAt + sim.total * sim.gameMs;
}

/**
 * The fetch of a simulation instead of the backend. An injected fault acts like the real one: old score,
 * pause (429 with wait time) or no network.
 */
export async function fetchSimScore(meetingId: string, now = Date.now()): Promise<MeetingScoreResponse> {
  const [sim, fault] = await Promise.all([readSimulation(), readSimFault()]);

  if (!sim || sim.id !== meetingId) throw new SimMissingError();

  if (fault && fault.until > now) {
    if (fault.kind === 'offline') throw new TypeError('Network request failed');

    if (fault.kind === 'pause') {
      throw new ApiError('Simulated rate limit', 429, 'rate_limited', undefined, PAUSE_SECONDS, 'kind_budget_exhausted');
    }

    // The score from before the fault stays and counts as five minutes old
    const frozen = getSimScore(sim, fault.until - SIM_FAULT_MS);

    return { data: frozen.data, meta: { source: 'stale', fetchedAt: new Date(now - STALE_AGE_MS).toISOString(), cacheTtlMs: sim.gameMs } };
  }

  return getSimScore(sim, now);
}
