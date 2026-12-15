import { useCallback, useEffect, useRef, useState } from 'react';
import { ttApi } from '@/src/api/tttracker';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { RoundFilter, TeamApiClient, TeamBalance, TeamContext } from '../types';
import { normalizeBalances } from '../utils';

const EMPTY_BALANCES: Record<RoundFilter, TeamBalance[]> = { gesamt: [], vr: [], rr: [] };

type UseTeamBalancesArgs = {
    team: TeamContext;
    hasLeagueContext: boolean;
    balancesTabActive: boolean;
    roundFilter: RoundFilter;
    refreshTick: number;
    addWarning: (message: string) => void;
};

/**
 * Balances per round. The total comes with the team load (`setTotalBalances`); first and second half load only
 * when the tab is open. After a background update (refreshTick) the chosen round is read again, which costs no
 * myTischtennis request because it comes from the device.
 */
export function useTeamBalances({ team, hasLeagueContext, balancesTabActive, roundFilter, refreshTick, addWarning }: UseTeamBalancesArgs) {
    const { t } = useI18n();
    const [balancesByRound, setBalancesByRound] = useState(EMPTY_BALANCES);
    const [roundLoading, setRoundLoading] = useState(false);
    // Rounds already loaded (key teamId:round:refreshTick).
    const loadedRoundsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        loadedRoundsRef.current = new Set();
        setBalancesByRound(EMPTY_BALANCES);
    }, [team.teamId]);

    // Rounds that are already loaded stay.
    const setTotalBalances = useCallback((balances: TeamBalance[]) => {
        setBalancesByRound((current) => ({ ...current, gesamt: balances }));
    }, []);

    useEffect(() => {
        const api = ttApi as unknown as TeamApiClient;

        if (!balancesTabActive || roundFilter === 'gesamt' || !hasLeagueContext || !api.getTeamBalances) return;

        const teamId = team.teamId;
        const loadKey = `${teamId}:${roundFilter}:${refreshTick}`;

        if (!teamId || loadedRoundsRef.current.has(loadKey)) return;

        loadedRoundsRef.current.add(loadKey);

        let active = true;

        setRoundLoading(true);

        api.getTeamBalances(team.association!, team.apiSeason, team.groupId!, team.leagueSlug, teamId, team.teamNameSlug, roundFilter)
            .then((response) => {
                if (!active) return;

                setBalancesByRound((current) => ({ ...current, [roundFilter]: normalizeBalances(response, t) }));
            })
            .catch(() => {
                loadedRoundsRef.current.delete(loadKey);

                if (active) addWarning(t('team.balancesLoadError'));
            })
            .finally(() => {
                if (active) setRoundLoading(false);
            });

        return () => {
            active = false;
            setRoundLoading(false);
        };
    }, [
        addWarning,
        balancesTabActive,
        hasLeagueContext,
        refreshTick,
        roundFilter,
        t,
        team.apiSeason,
        team.association,
        team.groupId,
        team.leagueSlug,
        team.teamId,
        team.teamNameSlug,
    ]);

    return { balancesByRound, setTotalBalances, roundLoading };
}
