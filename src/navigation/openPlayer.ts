import { router } from 'expo-router';

export type OpenPlayerProfileInput = {
  nuid: string;
  name?: string;
  organization?: string;
  clubNumber?: string;
  clubName?: string;
};

// Opens the player profile. Empty values are left out so they do not occupy route parameters.
export function openPlayerProfile(player: OpenPlayerProfileInput) {
  const params: { nuid: string } & Record<string, string> = { nuid: player.nuid };

  for (const key of ['name', 'organization', 'clubNumber', 'clubName'] as const) {
    const value = player[key]?.trim();
    if (value) params[key] = value;
  }

  router.push({ pathname: '/player/[nuid]', params });
}

// For names without an ID: opens the search with prefilled text.
export function searchPlayerByName(name: string) {
  const q = name.trim();
  if (!q) return;

  router.push({ pathname: '/search', params: { q } });
}
