import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { addFavorite, isFavorite as readIsFavorite, removeFavorite } from '@/src/storage/favorites';
import { hapticLight } from '@/src/utils/haptics';

// Alles, was die Mannschaftsseite zum Öffnen braucht (genau die Route Parameter von /team/[teamId]).
export type TeamFavoriteInput = {
  teamId?: string;
  teamName?: string;
  teamNameSlug?: string;
  leagueTitle?: string;
  association?: string;
  groupId?: string;
  season?: string;
  leagueSlug?: string;
  clubOrganization?: string;
  clubNumber?: string;
  clubLogoUrl?: string;
};

function buildParams(input: TeamFavoriteInput): Record<string, string> {
  return {
    teamId: input.teamId ?? '',
    teamName: input.teamName ?? '',
    teamNameSlug: input.teamNameSlug ?? '',
    leagueTitle: input.leagueTitle ?? '',
    association: input.association ?? '',
    groupId: input.groupId ?? '',
    season: input.season ?? '',
    leagueSlug: input.leagueSlug ?? 'x',
    clubOrganization: input.clubOrganization ?? '',
    clubNumber: input.clubNumber ?? '',
    clubLogoUrl: input.clubLogoUrl ?? '',
  };
}

// Stern einer Mannschaft. Der Zustand wird beim Anzeigen der Seite neu gelesen, damit ein Wechsel auf einer anderen
// Seite (z. B. Favoriten) nicht veraltet.
export function useTeamFavorite(input: TeamFavoriteInput, options?: { haptic?: boolean }) {
  const [isFavorite, setIsFavorite] = useState(false);
  const inputRef = useRef(input);
  const teamId = input.teamId ?? '';

  inputRef.current = input;

  useFocusEffect(
      useCallback(() => {
        if (!teamId) {
          setIsFavorite(false);
          return;
        }

        readIsFavorite('team', teamId)
            .then(setIsFavorite)
            .catch(() => undefined);
      }, [teamId]),
  );

  const toggle = useCallback(async () => {
    const current = inputRef.current;

    if (!current.teamId) return;

    if (options?.haptic !== false) hapticLight();

    try {
      if (isFavorite) {
        await removeFavorite('team', current.teamId);
        setIsFavorite(false);
        return;
      }

      await addFavorite({
        id: current.teamId,
        type: 'team',
        title: current.teamName || current.teamId,
        subtitle: current.leagueTitle || undefined,
        params: buildParams(current),
      });
      setIsFavorite(true);
    } catch {
      // Keine sichtbare Statusmeldung: Der Stern bleibt einfach im bisherigen Zustand.
    }
  }, [isFavorite, options?.haptic]);

  return { isFavorite, toggle, canFavorite: Boolean(teamId) };
}
