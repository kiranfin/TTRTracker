import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RankingFilter } from '../features/rankings/types';
import { DEFAULT_RANKING_FILTER, normalizeRankingFilter } from '../features/rankings/utils';

const RANKING_FILTER_KEY = 'tttracker.rankings.filter';

// Der zuletzt gewählte Filter der Andro Rangliste. Ungültige oder alte Einträge werden zum Standard.
export async function getRankingFilter(): Promise<RankingFilter> {
  try {
    const raw = await AsyncStorage.getItem(RANKING_FILTER_KEY);

    return raw ? normalizeRankingFilter(JSON.parse(raw)) : DEFAULT_RANKING_FILTER;
  } catch {
    return DEFAULT_RANKING_FILTER;
  }
}

export async function setRankingFilter(filter: RankingFilter): Promise<void> {
  await AsyncStorage.setItem(RANKING_FILTER_KEY, JSON.stringify(filter));
}
