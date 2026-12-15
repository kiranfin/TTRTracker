// Same formula as in the backend (tt-tracker-backend/src/rating/formula.ts), with the same test values:
//   expectedResult(1500, 1500) = 0.5
//   expectedResult(1650, 1500) = 10/11
//   ratingChange(1500, 1500, win) = +8, loss = -8
//   ratingChange(1500, 1650, win) = +15, loss = -1
//   ratingChange(1650, 1500, win) = +1, loss = -15

/** Scaling of the rating difference: with a 150 point gap the stronger player wins with about 91 percent. */
export const TTR_SCALE = 150;

/** Change factor without surcharges. */
export const BASE_K = 16;

/** Expected win probability of player A against B: 1 / (1 + 10^((B - A) / 150)). */
export function expectedResult(own: number, opponent: number) {
  return 1 / (1 + 10 ** ((opponent - own) / TTR_SCALE));
}

/** Point change for player A after a single: round((result - expectation) * k). */
export function ratingChange(params: { own: number; opponent: number; won: boolean; k?: number }) {
  const result = params.won ? 1 : 0;

  return Math.round((result - expectedResult(params.own, params.opponent)) * (params.k ?? BASE_K));
}

/**
 * Change of one player over a whole event (for example a match day): sum of all results minus sum of all expectations, times the change constant, rounded once. All expectations use the TTR before the event.
 * Source: "Beschreibung der andro-Rangliste" (DTTB, as of 14.08.2025), section "Wie wird der TTR-Wert überhaupt berechnet?".
 */
export function eventChange(params: { own: number; k: number; games: { opponent: number; won: boolean }[] }) {
  const sum = params.games.reduce(
    (total, game) => total + (game.won ? 1 : 0) - expectedResult(params.own, game.opponent),
    0,
  );

  return Math.round(sum * params.k);
}

/** Change for win and loss at a glance. */
export function ratingChangeRange(own: number, opponent: number, k = BASE_K) {
  return {
    win: ratingChange({ own, opponent, won: true, k }),
    loss: ratingChange({ own, opponent, won: false, k }),
  };
}

/** "+8" or "-8", to display the point change. */
export function formatChange(value: number) {
  return value > 0 ? `+${value}` : String(value);
}
