import { BASE_K } from '@/src/utils/ttr';

// Änderungskonstante des TTR. Quelle: "Beschreibung der andro-Rangliste" (DTTB, Stand 14.08.2025):
//   16 als Grundwert
//   +4 für 15 Einzel, wenn es in den letzten 365 Tagen keine bewertete Veranstaltung des Spielers gegeben hat
//   +4, wenn die Anzahl bewerteter Einzel des Spielers < 30 ist
//   +4, wenn das Alter des Spielers < 21 Jahre ist
//   +4, wenn das Alter des Spielers < 16 Jahre ist
// Damit liegt die Konstante immer zwischen 16 und 32. Alter und 21er Grenze sind hier über den Jahrgang genähert.

export const K_STEP = 4;
export const K_OPTIONS = [16, 20, 24, 28, 32] as const;

export const FEW_GAMES_LIMIT = 30;
export const COMEBACK_GAMES = 15;
export const COMEBACK_PAUSE_DAYS = 365;

export type KReason = 'youth16' | 'youth21' | 'fewGames' | 'comeback';

export type ChangeConstantInput = {
  /** Geburtsjahr, fehlt es, gibt es keinen Jugend Zuschlag. */
  birthYear?: number | null;
  /** Bewertete Einzel insgesamt, fehlt der Wert, gibt es keinen Zuschlag. */
  gamesTotal?: number | null;
  /** Kein bewertetes Einzel in den letzten 365 Tagen. */
  inactiveOverYear?: boolean;
  /** Einzel seit der Rückkehr nach der Pause, gilt nur zusammen mit einer Pause davor. */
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
