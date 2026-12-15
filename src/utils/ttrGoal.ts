export type TtrGoalProgress = {
  reached: boolean;
  // Points still missing, 0 once reached
  remaining: number;
  // Share of the way from the start value to the goal, 0 to 1
  fraction: number;
};

/** How far the TTR is on the way from `start` (the value at the start of the season) to `goal`. */
export function getTtrGoalProgress(ttr: number, start: number, goal: number): TtrGoalProgress {
  const reached = ttr >= goal;
  const span = goal - start;
  const fraction = reached ? 1 : span > 0 ? Math.min(1, Math.max(0, (ttr - start) / span)) : 0;

  return { reached, remaining: Math.max(0, goal - ttr), fraction };
}
