import { useEffect, useState } from 'react';

import { ttApi } from '@/src/api/tttracker';
import { normalizeClub } from '@/src/utils/normalizers';
import type { ClubRouteParams } from '../types';
import { normalizeClubLookupText } from '../utils';

/**
 * Without a club key in the route parameters the club is searched by name. Returns the best match or null.
 */
export function useResolvedClub(routeClubKey: string, clubName: string | undefined) {
  const [resolved, setResolved] = useState<ClubRouteParams | null>(null);

  useEffect(() => {
    let active = true;

    async function resolveClubKeyFromClubName() {
      setResolved(null);

      if (routeClubKey) return;

      const searchName = clubName?.trim();

      if (!searchName) return;

      try {
        const rows = await ttApi.searchClubs(searchName);

        if (!active) return;

        const normalizedClubs = Array.isArray(rows) ? rows.map((row) => normalizeClub(row)) : [];
        const wantedName = normalizeClubLookupText(searchName);

        const exactMatch = normalizedClubs.find((club) => normalizeClubLookupText(club.name) === wantedName);

        const fuzzyMatch =
          exactMatch ??
          normalizedClubs.find((club) => {
            const candidateName = normalizeClubLookupText(club.name);

            return candidateName.includes(wantedName) || wantedName.includes(candidateName);
          });

        if (!fuzzyMatch) return;

        setResolved({
          clubKey: fuzzyMatch.id,
          title: fuzzyMatch.name,
          organization: fuzzyMatch.organization ?? '',
          organizationName: fuzzyMatch.organizationName ?? '',
          clubNumber: fuzzyMatch.clubNumber ?? '',
          state: fuzzyMatch.state ?? '',
          externalId: fuzzyMatch.externalId ?? '',
        });
      } catch {
        if (!active) return;

        setResolved(null);
      }
    }

    resolveClubKeyFromClubName().catch(() => undefined);

    return () => {
      active = false;
    };
  }, [routeClubKey, clubName]);

  return resolved;
}
