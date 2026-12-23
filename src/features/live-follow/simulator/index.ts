export { SIM_ID_PREFIX, SIM_TOTAL, SIM_HOME_TEAM, SIM_AWAY_TEAM, SIM_WIDGET_KEEP_MS, SIM_FAULT_MS, SIM_MIN_DELAY_MS, SIM_ERROR_DELAY_MS, SIM_GIVE_UP_EXTRA_MS, isSimId, SimMissingError, readSimulation, writeSimulation, readSimFault, writeSimFault, createSimulation } from './storage';
export type { SimOutcome, SimFaultKind, Simulation, SimFault } from './storage';
export { getSimScore, getSimEndMs, fetchSimScore } from './plan';
