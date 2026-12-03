import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError } from '@/src/api/client';
import type { MeetingScore, MeetingScoreGame, MeetingScoreResponse } from '@/src/types/tttracker';

// Die Simulation "Live testen" (Debug): ein erfundenes Spiel, das ohne Netz und ohne myTischtennis abläuft. Der Stand
// ergibt sich allein aus der Uhrzeit, deshalb geht es nach einem Neustart der App an der richtigen Stelle weiter.
// Dieses Modul kennt weder den Dienst noch das Widget, damit state, task und writers es ohne Kreise laden können.

export const SIM_ID_PREFIX = 'sim-';
export const SIM_TOTAL = 16;
export const SIM_HOME_TEAM = 'Test Heim';
export const SIM_AWAY_TEAM = 'Test Gast';
// So lange zeigt das Widget die Simulation nach dem Ende noch
export const SIM_WIDGET_KEEP_MS = 10 * 60 * 1000;
// So lange gilt eine eingespielte Störung
export const SIM_FAULT_MS = 2 * 60 * 1000;
// Wie alt ein Stand bei der Störung "Alter Stand" angeblich ist
const STALE_AGE_MS = 5 * 60 * 1000;
const PAUSE_SECONDS = 60;
// Kürzester Abstand der Abrufe einer Simulation
export const SIM_MIN_DELAY_MS = 5 * 1000;
export const SIM_ERROR_DELAY_MS = 10 * 1000;
// Nach dem erwarteten Ende wird noch so lange gewartet, bevor das Verfolgen aufgibt
export const SIM_GIVE_UP_EXTRA_MS = 10 * 60 * 1000;

const STORAGE_SIM = 'tttracker.liveFollow.sim';
const STORAGE_FAULT = 'tttracker.liveFollow.simFault';

export type SimOutcome = 'win' | 'loss' | 'draw' | 'random';
export type SimFaultKind = 'stale' | 'pause' | 'offline';

export type Simulation = {
  id: string;
  // Beginn in Millisekunden (lokale Uhr)
  startAt: number;
  // Dauer eines Spiels der Begegnung: 10 s (schnell) oder 60 s (echt)
  gameMs: number;
  outcome: SimOutcome;
  seed: number;
  total: number;
};

export type SimFault = { kind: SimFaultKind; until: number };

export function isSimId(meetingId: string | null | undefined) {
  return typeof meetingId === 'string' && meetingId.startsWith(SIM_ID_PREFIX);
}

/** Die Simulation gibt es nicht mehr (beendet), obwohl noch ein Eintrag in der Liste steht. */
export class SimMissingError extends Error {
  constructor() {
    super('Simulation not found');
    this.name = 'SimMissingError';
  }
}

function isSimulation(value: unknown): value is Simulation {
  if (!value || typeof value !== 'object') return false;

  const sim = value as Partial<Simulation>;

  return (
    typeof sim.id === 'string' &&
    isSimId(sim.id) &&
    typeof sim.startAt === 'number' &&
    typeof sim.gameMs === 'number' &&
    sim.gameMs > 0 &&
    typeof sim.seed === 'number' &&
    typeof sim.total === 'number' &&
    sim.total > 0 &&
    (sim.outcome === 'win' || sim.outcome === 'loss' || sim.outcome === 'draw' || sim.outcome === 'random')
  );
}

export async function readSimulation(): Promise<Simulation | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_SIM);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    return isSimulation(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeSimulation(sim: Simulation | null) {
  if (sim) await AsyncStorage.setItem(STORAGE_SIM, JSON.stringify(sim));
  else await AsyncStorage.removeItem(STORAGE_SIM);
}

export async function readSimFault(): Promise<SimFault | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_FAULT);
    const parsed = raw ? (JSON.parse(raw) as Partial<SimFault>) : null;

    if (parsed && (parsed.kind === 'stale' || parsed.kind === 'pause' || parsed.kind === 'offline') && typeof parsed.until === 'number') {
      return { kind: parsed.kind, until: parsed.until };
    }
  } catch {
    // Ein kaputter Eintrag zählt als keine Störung.
  }

  return null;
}

export async function writeSimFault(fault: SimFault | null) {
  if (fault) await AsyncStorage.setItem(STORAGE_FAULT, JSON.stringify(fault));
  else await AsyncStorage.removeItem(STORAGE_FAULT);
}

/** Eine neue Simulation. `delayMs` ist die Zeit bis zum Beginn (0 = sofort). */
export function createSimulation(options: { gameMs: number; outcome: SimOutcome; delayMs: number }, now = Date.now()): Simulation {
  return {
    id: `${SIM_ID_PREFIX}${now}`,
    startAt: now + options.delayMs,
    gameMs: options.gameMs,
    outcome: options.outcome,
    seed: Math.floor(Math.random() * 2 ** 31),
    total: SIM_TOTAL,
  };
}

// Kleiner Zufallsgenerator mit festem Startwert: dieselbe Simulation liefert zu jeder Zeit dieselben Spiele.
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
  // Sätze, die der Verlierer des Spiels holt (0 bis 2)
  loserSets: number;
};

// Wie viele der Spiele das Heimteam gewinnt, wenn der Ausgang vorgegeben ist (bei 16 Spielen: 9:7, 7:9 oder 8:8)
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
    // Welche Spiele das Heimteam gewinnt, wird gemischt, damit der Stand nicht immer gleich verläuft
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

// Reihenfolge der Sätze eines Spiels: "w" holt der Gewinner, "l" der Verlierer. Das Spiel endet immer mit einem "w".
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
  // Ein laufendes Spiel hat mindestens einen und höchstens alle Sätze bis auf den letzten gespielt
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

/** Der Stand der Simulation zu einem Zeitpunkt, in der Form der Antwort des Backends. Rein aus der Zeit berechnet. */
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
    // Vor dem Beginn gibt es noch keinen Stand, wie beim echten Bericht einer Begegnung ohne Eintragungen
    matches_home: started ? matchesHome : null,
    matches_guest: started ? matchesGuest : null,
    sets_home: started ? setsHome : null,
    sets_guest: started ? setsGuest : null,
    games,
    gamesTotal: games.length,
  };

  return { data, meta: { source: 'upstream', fetchedAt: new Date(now).toISOString(), cacheTtlMs: sim.gameMs } };
}

/** Wann die Simulation voraussichtlich zu Ende ist. */
export function getSimEndMs(sim: Simulation) {
  return sim.startAt + sim.total * sim.gameMs;
}

/**
 * Der Abruf einer Simulation anstelle des Backends. Eine eingespielte Störung wirkt wie die echte: alter Stand,
 * Pause (429 mit Wartezeit) oder kein Netz.
 */
export async function fetchSimScore(meetingId: string, now = Date.now()): Promise<MeetingScoreResponse> {
  const [sim, fault] = await Promise.all([readSimulation(), readSimFault()]);

  if (!sim || sim.id !== meetingId) throw new SimMissingError();

  if (fault && fault.until > now) {
    if (fault.kind === 'offline') throw new TypeError('Network request failed');

    if (fault.kind === 'pause') {
      throw new ApiError('Simulated rate limit', 429, 'rate_limited', undefined, PAUSE_SECONDS, 'kind_budget_exhausted');
    }

    // Der Stand von vor der Störung bleibt stehen und gilt als fünf Minuten alt
    const frozen = getSimScore(sim, fault.until - SIM_FAULT_MS);

    return { data: frozen.data, meta: { source: 'stale', fetchedAt: new Date(now - STALE_AGE_MS).toISOString(), cacheTtlMs: sim.gameMs } };
  }

  return getSimScore(sim, now);
}
