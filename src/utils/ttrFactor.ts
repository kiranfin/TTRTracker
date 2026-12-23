import { BASE_K } from '@/src/utils/ttr';

// Change constant of the TTR. Source: "Beschreibung der andro-Rangliste" (DTTB, as of 14.08.2025):
//   16 as the base value
//   +4 for 15 singles if the player had no rated event in the last 365 days
//   +4 if the number of rated singles of the player is < 30
//   +4 if the age of the player is < 21 years
//   +4 if the age of the player is < 16 years
// So the constant is always between 16 and 32. Age and the 21 limit are approximated here via the birth year.

export const K_STEP = 4;
export const K_OPTIONS = [16, 20, 24, 28, 32] as const;

export const FEW_GAMES_LIMIT = 30;
export const COMEBACK_GAMES = 15;
export const COMEBACK_PAUSE_DAYS = 365;

export type KReason = 'youth16' | 'youth21' | 'fewGames' | 'comeback';

export type ChangeConstantInput = {
  /** Geburtsjahr, fehlt es, gibt es keinen Jugend Zuschlag. */
  birthYear?: number | null;
  /** Rated singles in total, if the value is missing there is no surcharge. */
  gamesTotal?: number | null;
  /** No rated single in the last 365 days. */
  inactiveOverYear?: boolean;
  /** Singles since the return after the break, only applies together with a break before. */
  gamesSinceReturn?: number | null;
  today?: Date;
};

export function changeConstant(input: ChangeConstantInput): { k: number; reasons: KReason[] } {
  const reasons: KReason[] = [];
  const year = (input.today ?? new Date()).getFullYear();

  if (typeof input.birthYear === 'number') {
    const age = year - input.birthYear;

    if (age < 16) reasons.push('youth16');
    if (age < 21) reasons.push('youth21');
  }

  if (typeof input.gamesTotal === 'number' && input.gamesTotal < FEW_GAMES_LIMIT) reasons.push('fewGames');

  const returning =
    typeof input.gamesSinceReturn === 'number' ? input.gamesSinceReturn < COMEBACK_GAMES : input.inactiveOverYear === true;

  if (returning) reasons.push('comeback');

  return { k: BASE_K + reasons.length * K_STEP, reasons };
}
