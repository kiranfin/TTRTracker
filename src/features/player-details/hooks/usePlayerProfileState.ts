import { useEffect, useState } from 'react';

import type { useI18n } from '@/src/i18n/I18nProvider';
import { addFavorite, isFavorite, removeFavorite } from '@/src/storage/favorites';
import {
  clearMePlayerNuid,
  getMePlayerNuid,
  normalizeMePlayerNuid,
  setMePlayerName,
  setMePlayerNuid as saveMePlayerNuid,
} from '@/src/storage/mePlayer';
import { hapticLight } from '@/src/utils/haptics';
import { PLAYER_FAVORITE_TYPE } from '../utils';

type Args = {
  nuid: string | undefined;
  displayName: string;
  clubName: string | undefined;
  currentTtr: number | undefined;
  qTtr: number | undefined;
  t: ReturnType<typeof useI18n>['t'];
};

/** Whether the viewed player is "me" or a favorite, and the actions that change that. */
export function usePlayerProfileState({ nuid, displayName, clubName, currentTtr, qTtr, t }: Args) {
  const [storedMePlayerNuid, setStoredMePlayerNuid] = useState<string | null>(null);
  const [mePlayerLoading, setMePlayerLoading] = useState(false);
  // Prevents the "Is this you?" hint from flashing briefly before the storage is read.
  const [mePlayerChecked, setMePlayerChecked] = useState(false);
  const [isFavoritePlayer, setIsFavoritePlayer] = useState(false);

  const normalizedCurrentNuid = normalizeMePlayerNuid(nuid);
  const hasMePlayer = normalizeMePlayerNuid(storedMePlayerNuid).length > 0;
  const isMeProfile =
    normalizedCurrentNuid.length > 0 && normalizeMePlayerNuid(storedMePlayerNuid) === normalizedCurrentNuid;
  const canClaimProfile = mePlayerChecked && !hasMePlayer && normalizedCurrentNuid.length > 0;

  useEffect(() => {
    let active = true;

    getMePlayerNuid()
      .then((stored) => {
        if (active) setStoredMePlayerNuid(stored);
      })
      .catch(() => {
        if (active) setStoredMePlayerNuid(null);
      })
      .finally(() => {
        if (active) setMePlayerChecked(true);
      });

    return () => {
      active = false;
    };
  }, [nuid]);

  useEffect(() => {
    let active = true;

    if (!normalizedCurrentNuid) {
      setIsFavoritePlayer(false);
      return;
    }

    isFavorite(PLAYER_FAVORITE_TYPE, normalizedCurrentNuid)
      .then((favorite) => {
        if (active) setIsFavoritePlayer(favorite);
      })
      .catch(() => {
        if (active) setIsFavoritePlayer(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedCurrentNuid]);

  async function toggleMeProfile() {
    if (!nuid) return;

    setMePlayerLoading(true);

    try {
      if (isMeProfile) {
        await clearMePlayerNuid();
        setStoredMePlayerNuid(null);
        hapticLight();
        return;
      }

      const saved = await saveMePlayerNuid(normalizedCurrentNuid);
      await setMePlayerName(displayName);
      setStoredMePlayerNuid(saved);
      hapticLight();
    } catch {
      // No visible status message: the hint just stays in its previous state.
    } finally {
      setMePlayerLoading(false);
    }
  }

  async function toggleFavoritePlayer() {
    if (!normalizedCurrentNuid) return;

    try {
      if (isFavoritePlayer) {
        await removeFavorite(PLAYER_FAVORITE_TYPE, normalizedCurrentNuid);
        setIsFavoritePlayer(false);
        hapticLight();
        return;
      }

      await addFavorite({
        type: PLAYER_FAVORITE_TYPE,
        id: normalizedCurrentNuid,
        title: displayName,
        name: displayName,
        label: displayName,
        subtitle: clubName ?? t('entities.clubUnknown'),
        description: clubName,
        clubName,
        nuid: normalizedCurrentNuid,
        ttr: currentTtr,
        qttr: qTtr,
        meta: currentTtr !== undefined ? `TTR ${currentTtr}` : undefined,
      } as Parameters<typeof addFavorite>[0]);

      setIsFavoritePlayer(true);
      hapticLight();
    } catch {
      // No visible status message: the star just stays in its previous state.
    }
  }

  return {
    storedMePlayerNuid,
    normalizedCurrentNuid,
    hasMePlayer,
    isMeProfile,
    canClaimProfile,
    mePlayerLoading,
    isFavoritePlayer,
    toggleMeProfile,
    toggleFavoritePlayer,
  };
}
