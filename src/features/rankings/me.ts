import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid } from '@/src/storage/mePlayer';
import type { PlayerLookup } from '@/src/api/tttracker';

export type MePlayerLookup = { nuid: string; lookup: PlayerLookup };

// Spieler und Verein aus dem Ich Profil, so wie das Backend sie zum Finden der Vereinsliste braucht.
// null, wenn kein Profil gespeichert ist oder weder Verein noch Name bekannt sind.
export async function getMePlayerLookup(): Promise<MePlayerLookup | null> {
  const [nuid, club, name] = await Promise.all([getMePlayerNuid(), getMeClub(), getMePlayerName()]);

  if (!nuid || (!club && !name)) return null;

  return {
    nuid,
    lookup: {
      organization: club?.organization,
      clubNumber: club?.clubNumber,
      clubName: club?.clubName ?? club?.title,
      name: name ?? undefined,
    },
  };
}
