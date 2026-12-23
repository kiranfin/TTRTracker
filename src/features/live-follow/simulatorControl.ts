import { refreshWidgets } from '@/src/features/widget/refresh';
import { isWidgetPlaced, writeWidgetSnapshot } from '@/src/features/widget/snapshot';
import { startFollow, stopFollow, type StartFollowResult } from './api';
import {
  createSimulation,
  isSimId,
  readSimFault,
  readSimulation,
  SIM_AWAY_TEAM,
  SIM_FAULT_MS,
  SIM_HOME_TEAM,
  writeSimFault,
  writeSimulation,
  type SimFaultKind,
  type SimOutcome,
  type Simulation,
} from './simulator';
import { getFollows } from './storage';

// What the debug sheet does with the simulation: start (through the same way as real following, so with
// permissions, channels and watchdog), stop and inject faults.

export type StartSimulationOptions = {
  // Dauer eines Spiels in Millisekunden (10 000 schnell, 60 000 echt)
  gameMs: number;
  outcome: SimOutcome;
  // Time until the start, 0 for immediately
  delayMs: number;
};

async function clearWidgetSim() {
  try {
    await writeWidgetSnapshot({ simMatch: undefined });

    if (await isWidgetPlaced()) await refreshWidgets();
  } catch {
    // Widgets are a bonus.
  }
}

/** Ends the running simulation (notification, entry in the list, state, fault, display in the widget). */
export async function stopSimulation() {
  const sim = await readSimulation();
  const follows = await getFollows();
  const ids = new Set(follows.filter((follow) => isSimId(follow.meetingId)).map((follow) => follow.meetingId));

  if (sim) ids.add(sim.id);

  for (const id of ids) await stopFollow(id);

  await writeSimulation(null);
  await writeSimFault(null);
  await clearWidgetSim();
}

/** Starts a new simulation. A running one is ended first (there is at most one). */
export async function startSimulation(options: StartSimulationOptions): Promise<{ result: StartFollowResult; sim: Simulation }> {
  await stopSimulation();

  const sim = createSimulation(options);

  await writeSimulation(sim);

  const result = await startFollow({
    meetingId: sim.id,
    routeParams: { meetingId: sim.id },
    homeTeam: SIM_HOME_TEAM,
    awayTeam: SIM_AWAY_TEAM,
    startMs: sim.startAt,
    sim: { gameMs: sim.gameMs, total: sim.total },
  });

  if (result !== 'started') await writeSimulation(null);

  return { result, sim };
}

/** Injects a fault for two minutes. Tapping the same fault again removes it. */
export async function toggleSimFault(kind: SimFaultKind) {
  const current = await readSimFault();

  if (current && current.kind === kind && current.until > Date.now()) {
    await writeSimFault(null);

    return null;
  }

  const fault = { kind, until: Date.now() + SIM_FAULT_MS };

  await writeSimFault(fault);

  return fault;
}
