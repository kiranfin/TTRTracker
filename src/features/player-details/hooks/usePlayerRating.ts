import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ttApi } from '@/src/api/tttracker';
import { getRankBadgesEnabled } from '@/src/storage/rankBadges';
import type { PlayerRanks, PlayerRating, PlayerTtrEstimate } from '@/src/types/tttracker';
import { getFreshness, type Freshness } from '@/src/utils/staleness';
import { TTR_ESTIMATE_ENABLED } from '../estimate';

export type PlayerLookupArgs = {
  nuid: string | undefined;
  clubOrganization: string | undefined;
  clubNumber: string | undefined;
  clubName: string | undefined;
  lookupName: string | undefined;
};

function canLookup({ nuid, clubOrganization, clubNumber, lookupName }: PlayerLookupArgs) {
  return Boolean(nuid && ((clubOrganization && clubNumber) || lookupName));
}

/**
 * The public TTR from the club list (with places) and the ranking badge switch. `refresh` fetches the value
 * anew without emptying the displayed one first (pull to refresh).
 */
export function usePlayerRating(args: PlayerLookupArgs) {
  const { nuid, clubOrganization, clubNumber, clubName, lookupName } = args;

  const [publicRating, setPublicRating] = useState<PlayerRating | null>(null);
  // Places from the same response as the public TTR, without a separate fetch.
  const [publicRanks, setPublicRanks] = useState<PlayerRanks | null>(null);
  const [ratingFreshness, setRatingFreshness] = useState<Freshness | null>(null);
  const [rankBadgesEnabled, setRankBadgesEnabled] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const keepOnReload = useRef(false);

  // The setting can change in the settings, so reread it each time the profile is shown.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      getRankBadgesEnabled()
        .then((enabled) => {
          if (active) setRankBadgesEnabled(enabled);
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, []),
  );

  // Public value from the club list. If that fails, the value from the route parameters simply stays.
  useEffect(() => {
    let active = true;

    if (!keepOnReload.current) {
      setPublicRating(null);
      setPublicRanks(null);
      setRatingFreshness(null);
    }

    keepOnReload.current = false;

    if (!nuid || !canLookup(args)) return;

    ttApi
      .getPlayerRating(nuid, { organization: clubOrganization, clubNumber, clubName, name: lookupName })
      .then((response) => {
        if (!active) return;

        setPublicRating(response.data.rating);
        setPublicRanks(response.data.ranks ?? null);
        setRatingFreshness(getFreshness(response.meta, response.data.rating?.asOf));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuid, clubOrganization, clubNumber, clubName, lookupName, reloadKey]);

  function refresh() {
    keepOnReload.current = true;
    setReloadKey((current) => current + 1);
  }

  return {
    publicRating,
    // Only with the ranking badge switched on (Settings > Appearance).
    ranks: rankBadgesEnabled ? publicRanks : null,
    ratingFreshness,
    refresh,
  };
}

/**
 * Without a myTischtennis connection the history is estimated from public match reports. Off for now
 * (TTR_ESTIMATE_ENABLED): then the public value from usePlayerRating stays.
 */
export function usePlayerEstimate(args: PlayerLookupArgs, unavailable: boolean) {
  const { nuid, clubOrganization, clubNumber, clubName, lookupName } = args;

  const [estimate, setEstimate] = useState<PlayerTtrEstimate | null>(null);
  const [estimateFreshness, setEstimateFreshness] = useState<Freshness | null>(null);

  useEffect(() => {
    let active = true;

    setEstimate(null);
    setEstimateFreshness(null);

    if (!TTR_ESTIMATE_ENABLED || !unavailable || !nuid || !canLookup(args)) return;

    ttApi
      .getPlayerTtrEstimate(nuid, { organization: clubOrganization, clubNumber, clubName, name: lookupName })
      .then((response) => {
        if (!active) return;

        setEstimate(response.data);
        setEstimateFreshness(getFreshness(response.meta, response.data.publicRating?.asOf));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nuid, clubOrganization, clubNumber, clubName, lookupName, unavailable]);

  return { estimate, estimateFreshness };
}
