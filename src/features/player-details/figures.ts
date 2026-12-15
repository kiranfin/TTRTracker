/** Where the Q-TTR stands against the TTR and by how many points. */
export type QttrGap = { kind: 'below' | 'above' | 'equal'; points: number };

/** How far the Q-TTR is from the TTR, for the line under the Q-TTR on the profile. */
export function getQttrGap(ttr: number, qttr: number): QttrGap {
  const difference = Math.round(qttr - ttr);

  if (difference === 0) return { kind: 'equal', points: 0 };

  return { kind: difference < 0 ? 'below' : 'above', points: Math.abs(difference) };
}

/** Points still missing to the best value, 0 once the TTR is at or above it. */
export function getBestValueRemaining(ttr: number, best: number) {
  return Math.max(0, Math.round(best - ttr));
}
