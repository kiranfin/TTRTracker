import { useCallback, useEffect, useRef } from 'react';
import { ttApi } from '@/src/api/tttracker';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { TeamApiClient, TeamPlayer } from '../types';
import { applyTtrToPlayers, enrichLineupWithTtr } from '../utils';

type UseTeamLineupTtrArgs = {
    teamId: string;
    // The lineup tab is open: only then the current TTR per player is fetched
    lineupTabActive: boolean;
    loading: boolean;
    lineup: TeamPlayer[];
    setLineup: (players: TeamPlayer[]) => void;
    addWarning: (message: string) => void;
};

/**
 * Current TTR per player, fetched once per team when the lineup tab opens. Without a myTischtennis connection
 * `enrichLineupWithTtr` requests nothing. Per player the remembered value counts for 12 hours.
 */
export function useTeamLineupTtr({ teamId, lineupTabActive, loading, lineup, setLineup, addWarning }: UseTeamLineupTtrArgs) {
    const { t } = useI18n();
    // Current TTR per player (playerId -> TTR), so it survives a silent reload.
    const ttrByPlayerIdRef = useRef<Map<string, string>>(new Map());
    // Team whose lineup was already enriched or is being enriched right now.
    const enrichedTeamRef = useRef<string | null>(null);
    const ttrWarningRef = useRef<string | null>(null);
    const lineupRef = useRef<TeamPlayer[]>([]);
    const teamIdRef = useRef('');

    teamIdRef.current = teamId;
    lineupRef.current = lineup;

    // When the team changes, nothing of the previous one belongs here any more.
    useEffect(() => {
        ttrByPlayerIdRef.current = new Map();
        enrichedTeamRef.current = null;
        ttrWarningRef.current = null;
    }, [teamId]);

    const applyKnownTtr = useCallback((players: TeamPlayer[]) => applyTtrToPlayers(players, ttrByPlayerIdRef.current), []);

    const hasLineup = lineup.length > 0;

    useEffect(() => {
        if (!lineupTabActive || loading || !hasLineup || !teamId) return;
        if (enrichedTeamRef.current === teamId) return;

        enrichedTeamRef.current = teamId;

        enrichLineupWithTtr(lineupRef.current, ttApi as unknown as TeamApiClient)
            .then((result) => {
                // Discard a late answer for another team.
                if (teamIdRef.current !== teamId) return;

                result.ttrByPlayerId.forEach((ttr, playerId) => ttrByPlayerIdRef.current.set(playerId, ttr));

                const merged = applyKnownTtr(lineupRef.current);

                setLineup(merged);

                const missing = result.connected ? merged.filter((player) => Boolean(player.id) && !player.qttr).length : 0;

                if (missing > 0) {
                    const message = t('team.ttrWarnings', { count: missing });

                    ttrWarningRef.current = message;
                    addWarning(message);
                }
            })
            .catch(() => {
                if (enrichedTeamRef.current === teamId) enrichedTeamRef.current = null;
            });
    }, [addWarning, applyKnownTtr, hasLineup, lineupTabActive, loading, setLineup, t, teamId]);

    return { applyKnownTtr, ttrWarningRef };
}
