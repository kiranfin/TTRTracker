import AsyncStorage from '@react-native-async-storage/async-storage';

// The simulation "Test live" (debug): an invented match that runs without network and without myTischtennis. The score depends only on the time, so after an app restart it continues at the right place.
// This module knows neither the service nor the widget so state, task and writers can load it without cycles.

export const SIM_ID_PREFIX = 'sim-';

export const SIM_TOTAL = 16;

export const SIM_HOME_TEAM = 'Test Heim';

export const SIM_AWAY_TEAM = 'Test Gast';

// For this long the widget still shows the simulation after the end
export const SIM_WIDGET_KEEP_MS = 10 * 60 * 1000;

// For this long an injected fault applies
export const SIM_FAULT_MS = 2 * 60 * 1000;

// How old a score supposedly is with the fault "Old score"
export const STALE_AGE_MS = 5 * 60 * 1000;

export const PAUSE_SECONDS = 60;

// Shortest interval between the fetches of a simulation
export const SIM_MIN_DELAY_MS = 5 * 1000;

export const SIM_ERROR_DELAY_MS = 10 * 1000;

// After the expected end it waits this long before following gives up
export const SIM_GIVE_UP_EXTRA_MS = 10 * 60 * 1000;

const STORAGE_SIM = 'tttracker.liveFollow.sim';

const STORAGE_FAULT = 'tttracker.liveFollow.simFault';

export type SimOutcome = 'win' | 'loss' | 'draw' | 'random';

export type SimFaultKind = 'stale' | 'pause' | 'offline';

export type Simulation = {
  id: string;
  // Beginn in Millisekunden (lokale Uhr)
  startAt: number;
  // Duration of one match of the meeting: 10 s (fast) or 60 s (real)
  gameMs: number;
  outcome: SimOutcome;
  seed: number;
  total: number;
};

export type SimFault = { kind: SimFaultKind; until: number };

export function isSimId(meetingId: string | null | undefined) {
  return typeof meetingId === 'string' && meetingId.startsWith(SIM_ID_PREFIX);
}

/** The simulation no longer exists (ended) although an entry is still in the list. */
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
    // A broken entry counts as no fault.
  }

  return null;
}

export async function writeSimFault(fault: SimFault | null) {
  if (fault) await AsyncStorage.setItem(STORAGE_FAULT, JSON.stringify(fault));
  else await AsyncStorage.removeItem(STORAGE_FAULT);
}

/** A new simulation. `delayMs` is the time until the start (0 = immediately). */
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
