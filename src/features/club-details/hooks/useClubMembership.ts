import { useEffect, useState } from 'react';

import type { useI18n } from '@/src/i18n/I18nProvider';
import { addFavorite, isFavorite, removeFavorite } from '@/src/storage/favorites';
import { clearMeClub, getMeClub, setMeClub, type MeClub } from '@/src/storage/meClub';
import { hapticLight } from '@/src/utils/haptics';
import { CLUB_FAVORITE_TYPE } from '../utils';

type Args = {
  organization: string | undefined;
  clubNumber: string | undefined;
  clubFavoriteIds: string[];
  title: string;
  clubName: string | undefined;
  state: string | undefined;
  organizationName: string | undefined;
  clubSlug: string | undefined;
  season: string;
  t: ReturnType<typeof useI18n>['t'];
};

/** Whether the club is "my club" or a favorite, and the buttons that change that. */
export function useClubMembership({
  organization,
  clubNumber,
  clubFavoriteIds,
  title,
  clubName,
  state,
  organizationName,
  clubSlug,
  season,
  t,
}: Args) {
  const [savedMeClub, setSavedMeClub] = useState<MeClub | null>(null);
  const [meClubChecked, setMeClubChecked] = useState(false);
  const [meClubLoading, setMeClubLoading] = useState(false);
  const [favoriteClubLoading, setFavoriteClubLoading] = useState(false);
  const [isFavoriteClub, setIsFavoriteClub] = useState(false);

  const clubFavoriteId = clubFavoriteIds[0] ?? '';

  // Hint "Set as my club" only as long as no club is stored at all.
  const canClaimClub = meClubChecked && !savedMeClub;
  const isMyClub =
    Boolean(organization && clubNumber && savedMeClub) &&
    savedMeClub?.organization === organization &&
    savedMeClub?.clubNumber === clubNumber;

  useEffect(() => {
    let active = true;

    getMeClub()
      .then((stored) => {
        if (active) setSavedMeClub(stored);
      })
      .catch(() => {
        if (active) setSavedMeClub(null);
      })
      .finally(() => {
        if (active) setMeClubChecked(true);
      });

    return () => {
      active = false;
    };
  }, [organization, clubNumber]);

  useEffect(() => {
    let active = true;

    if (!clubFavoriteId) {
      setIsFavoriteClub(false);
      return;
    }

    Promise.all(clubFavoriteIds.map((candidateId) => isFavorite(CLUB_FAVORITE_TYPE, candidateId)))
      .then((checks) => {
        if (active) setIsFavoriteClub(checks.some(Boolean));
      })
      .catch(() => {
        if (active) setIsFavoriteClub(false);
      });

    return () => {
      active = false;
    };
  }, [clubFavoriteId, clubFavoriteIds]);

  async function toggleMyClub() {
    if (!organization || !clubNumber) return;

    setMeClubLoading(true);

    try {
      if (isMyClub) {
        await clearMeClub();
        setSavedMeClub(null);
        hapticLight();
        return;
      }

      const saved = await setMeClub({
        organization,
        clubNumber,
        title,
        clubName: clubName ?? title,
        state,
        season,
        clubSlug: clubSlug ?? 'x',
      });

      setSavedMeClub(saved);
      hapticLight();
    } catch {
      // No visible status message: the button just stays in its previous state.
    } finally {
      setMeClubLoading(false);
    }
  }

  async function toggleFavoriteClub() {
    if (!clubFavoriteId || !organization || !clubNumber) return;

    setFavoriteClubLoading(true);

    try {
      if (isFavoriteClub) {
        await Promise.all(clubFavoriteIds.map((candidateId) => removeFavorite(CLUB_FAVORITE_TYPE, candidateId)));
        setIsFavoriteClub(false);
        hapticLight();
        return;
      }

      const subtitle = [state, organization].filter(Boolean).join(' • ') || t('club.defaultTitle');

      await addFavorite({
        type: CLUB_FAVORITE_TYPE,
        id: clubFavoriteId,
        title,
        name: title,
        label: title,
        subtitle,
        description: subtitle,
        organization,
        clubNumber,
        clubName: clubName ?? title,
        state,
        season,
        clubSlug: clubSlug ?? 'x',
        meta: clubNumber ? t('club.clubNumberShort', { clubNumber }) : undefined,
        params: {
          organization,
          organizationName: organizationName ?? '',
          clubNumber,
          clubName: clubName ?? title,
          state: state ?? '',
          season,
          clubSlug: clubSlug ?? 'x',
        },
      } as Parameters<typeof addFavorite>[0]);

      setIsFavoriteClub(true);
      hapticLight();
    } catch {
      // No visible status message: the button just stays in its previous state.
    } finally {
      setFavoriteClubLoading(false);
    }
  }

  return { canClaimClub, isMyClub, meClubLoading, isFavoriteClub, favoriteClubLoading, toggleMyClub, toggleFavoriteClub };
}
