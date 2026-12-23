import { getMeClub } from '@/src/storage/meClub';
import { getMePlayerName, getMePlayerNuid } from '@/src/storage/mePlayer';
import type { PlayerLookup } from '@/src/api/tttracker';

export type MePlayerLookup = { nuid: string; lookup: PlayerLookup };

// Player and club from the me-profile, as the backend needs them to find the club list.
// null if no profile is stored or neither club nor name is known.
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
