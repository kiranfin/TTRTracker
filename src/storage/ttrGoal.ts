import AsyncStorage from '@react-native-async-storage/async-storage';

const TTR_GOAL_KEY = 'tttracker.ttrGoal';

// Sinnvolle Grenzen für einen TTR Wert, alles andere ist ein Tippfehler.
export const TTR_GOAL_MIN = 500;
export const TTR_GOAL_MAX = 3000;

/** Das TTR Ziel des Nutzers (ganze Zahl), null wenn keins gesetzt ist. */
export async function getTtrGoal(): Promise<number | null> {
  try {
    const stored = await AsyncStorage.getItem(TTR_GOAL_KEY);
    const value = stored === null ? NaN : Number(stored);

    return Number.isInteger(value) && value >= TTR_GOAL_MIN && value <= TTR_GOAL_MAX ? value : null;
  } catch {
    return null;
  }
}

export async function setTtrGoal(goal: number | null): Promise<void> {
  if (goal === null) {
    await AsyncStorage.removeItem(TTR_GOAL_KEY);
  } else {
    await AsyncStorage.setItem(TTR_GOAL_KEY, String(Math.round(goal)));
  }
}

/** Eingabe aus dem Textfeld als Ziel, null wenn sie keine gültige Zahl ist. */
export function parseTtrGoal(input: string): number | null {
  const value = Number(input.trim().replace(',', '.'));

  return Number.isFinite(value) && Math.round(value) >= TTR_GOAL_MIN && Math.round(value) <= TTR_GOAL_MAX ? Math.round(value) : null;
}
