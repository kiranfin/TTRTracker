import { router } from 'expo-router';

export type OpenPlayerProfileInput = {
  nuid: string;
  name?: string;
  organization?: string;
  clubNumber?: string;
  clubName?: string;
};

// Öffnet das Spielerprofil. Leere Werte werden weggelassen, damit sie keine Route Parameter belegen.
export function openPlayerProfile(player: OpenPlayerProfileInput) {
  const params: { nuid: string } & Record<string, string> = { nuid: player.nuid };

  for (const key of ['name', 'organization', 'clubNumber', 'clubName'] as const) {
    const value = player[key]?.trim();
    if (value) params[key] = value;
  }

  router.push({ pathname: '/player/[nuid]', params });
}

// Für Namen ohne ID: öffnet die Suche mit vorausgefülltem Text.
export function searchPlayerByName(name: string) {
  const q = name.trim();
  if (!q) return;

  router.push({ pathname: '/search', params: { q } });
}
