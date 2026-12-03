import AsyncStorage from '@react-native-async-storage/async-storage';

const RANK_BADGES_KEY = 'tttracker.rankBadgesEnabled';

// Standardmäßig an: nur ein gespeichertes "false" schaltet die Ranglisten-Badges aus.
export async function getRankBadgesEnabled(): Promise<boolean> {
  const stored = await AsyncStorage.getItem(RANK_BADGES_KEY);
  return stored !== 'false';
}

export async function setRankBadgesEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(RANK_BADGES_KEY, enabled ? 'true' : 'false');
}
