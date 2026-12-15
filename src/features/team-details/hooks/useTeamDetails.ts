import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invalidateApiCache } from '@/src/api/client';
import { ttApi } from '@/src/api/tttracker';
import { useApiUpdates } from '@/src/hooks/useApiUpdates';
import { useLiveMatches } from '@/src/hooks/useLiveMatches';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useI18n } from '@/src/i18n/I18nProvider';
import { describeApiError } from '@/src/utils/apiErrors';
import { getCurrentSeason } from '@/src/utils/dates';
import { devOr } from '@/src/utils/errorText';
import { getResponseFreshness, type Freshness } from '@/src/utils/staleness';
import type { DetailTab, RoundFilter, TeamApiClient, TeamContext, TeamInfo, TeamPlayer, TeamScheduleMatch } from '../types';
import {
    buildBalanceSummary,
    buildScheduleSummary,
    filterScheduleByRound,
    normalizeBalances,
    normalizeLineup,
    normalizeSeasonForApi,
    normalizeTeamInfo,
    normalizeTeamSchedule,
    slugifyMyttPathSegment,
} from '../utils';
import { useTeamBalances } from './useTeamBalances';
import { useTeamFavorite } from './useTeamFavorite';
import { useTeamLineupTtr } from './useTeamLineupTtr';

// Emergency exit if the load effect never finishes while pulling to refresh.
const REFRESH_TIMEOUT_MS = 20000;

/** State, loading and refresh of the team page. The route only renders what this returns. */
export function useTeamDetails() {
    const params = useLocalSearchParams<Record<string, string>>();
    const { t, language } = useI18n();

    const [activeTab, setActiveTab] = useState<DetailTab>('infos');
    const [roundFilter, setRoundFilter] = useState<RoundFilter>('gesamt');
    const [teamInfo, setTeamInfo] = useState<TeamInfo | null>(null);
    const [lineup, setLineup] = useState<TeamPlayer[]>([]);
    const [loadedSchedule, setSchedule] = useState<TeamScheduleMatch[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [warning, setWarning] = useState<string | null>(null);
    const [playersFreshness, setPlayersFreshness] = useState<Freshness | null>(null);
    const [scheduleFreshness, setScheduleFreshness] = useState<Freshness | null>(null);
    const [balancesFreshness, setBalancesFreshness] = useState<Freshness | null>(null);
    // Raised when the app updated data of this team in the background. The data is then read again silently.
    const [refreshTick, setRefreshTick] = useState(0);
    const silentRef = useRef(false);
    // While pulling to refresh waits for the load to end, its completion sits here.
    const refreshDoneRef = useRef<(() => void) | null>(null);

    function finishRefresh() {
        refreshDoneRef.current?.();
        refreshDoneRef.current = null;
    }

    const addWarning = useCallback((message: string) => {
        setWarning((current) => (current?.includes(message) ? current : current ? `${current}\n${message}` : message));
    }, []);

    const team = useMemo<TeamContext>(() => {
        const teamName = params.teamName ?? t('team.defaultTitle');
        const season = params.season || getCurrentSeason();

        return {
            teamId: params.teamId ?? '',
            teamName,
            teamNameSlug: params.teamNameSlug ?? slugifyMyttPathSegment(teamName),
            leagueTitle: params.leagueTitle,
            association: params.association,
            groupId: params.groupId,
            season,
            apiSeason: normalizeSeasonForApi(season),
            leagueSlug: params.leagueSlug ?? 'x',
        };
    }, [params.association, params.groupId, params.leagueSlug, params.leagueTitle, params.season, params.teamId, params.teamName, params.teamNameSlug, t]);

    const hasLeagueContext = useMemo(
        () => Boolean(team.association && team.groupId && team.leagueSlug && team.teamNameSlug && team.apiSeason),
        [team.apiSeason, team.association, team.groupId, team.leagueSlug, team.teamNameSlug],
    );

    // Only matches of exactly this team are polled live.
    const isThisTeamMatch = useCallback(
        (match: TeamScheduleMatch) => Boolean(params.teamId) && (match.homeTeamId === params.teamId || match.awayTeamId === params.teamId),
        [params.teamId],
    );
    // Running matches with the score from the match report, which the schedule does not know.
    const schedule = useLiveMatches(loadedSchedule, { isRelevant: isThisTeamMatch, label: 'team' });

    const favorite = useTeamFavorite({
        teamId: team.teamId,
        teamName: team.teamName,
        teamNameSlug: team.teamNameSlug,
        leagueTitle: team.leagueTitle,
        association: team.association,
        groupId: team.groupId,
        season: team.season,
        leagueSlug: team.leagueSlug,
        clubOrganization: params.clubOrganization,
        clubNumber: params.clubNumber,
        clubLogoUrl: params.clubLogoUrl,
    });

    const { applyKnownTtr, ttrWarningRef } = useTeamLineupTtr({
        teamId: team.teamId,
        lineupTabActive: activeTab === 'lineup',
        loading,
        lineup,
        setLineup,
        addWarning,
    });

    const { balancesByRound, setTotalBalances, roundLoading } = useTeamBalances({
        team,
        hasLeagueContext,
        balancesTabActive: activeTab === 'balances',
        roundFilter,
        refreshTick,
        addWarning,
    });

    useEffect(() => {
        async function loadTeam() {
            const api = ttApi as unknown as TeamApiClient;

            if (!team.teamId) {
                setLoading(false);
                setError(t('team.missingTeamId'));
                finishRefresh();
                return;
            }

            if (!api.getTeamPlayers) {
                setLoading(false);
                setError(devOr(t, 'team.teamPlayersApiMissing', 'errors.loadFailed'));
                finishRefresh();
                return;
            }

            const silent = silentRef.current;
            silentRef.current = false;

            if (!silent) {
                setLoading(true);
                setError(null);
                setWarning(null);
            }

            try {
                const leagueArgs = [team.association!, team.apiSeason, team.groupId!, team.leagueSlug, team.teamId, team.teamNameSlug] as const;
                // Balances for the first and second half load only when the "Balances" tab needs them.
                const [playersResult, infoResult, scheduleResult, balancesResult] = await Promise.allSettled([
                    api.getTeamPlayers(team.teamId),
                    hasLeagueContext && api.getTeamInfos ? api.getTeamInfos(...leagueArgs) : Promise.resolve(null),
                    hasLeagueContext && api.getTeamSchedule ? api.getTeamSchedule(...leagueArgs, 'gesamt') : Promise.resolve(null),
                    hasLeagueContext && api.getTeamBalances ? api.getTeamBalances(...leagueArgs, 'gesamt') : Promise.resolve(null),
                ]);

                const warnings: string[] = [];

                setPlayersFreshness(playersResult.status === 'fulfilled' ? getResponseFreshness(playersResult.value) : null);
                setScheduleFreshness(scheduleResult.status === 'fulfilled' ? getResponseFreshness(scheduleResult.value) : null);
                setBalancesFreshness(balancesResult.status === 'fulfilled' ? getResponseFreshness(balancesResult.value) : null);

                if (playersResult.status === 'fulfilled') {
                    // The current TTR comes with the lineup tab. Until then the Q-TTR of the registration counts,
                    // values that were already loaded stay.
                    setLineup(applyKnownTtr(normalizeLineup(playersResult.value, team.teamName, t)));

                    if (ttrWarningRef.current) warnings.push(ttrWarningRef.current);
                } else {
                    setLineup([]);
                    warnings.push(t('team.lineupLoadError'));
                }

                if (infoResult.status === 'fulfilled') {
                    setTeamInfo(normalizeTeamInfo(infoResult.value, scheduleResult.status === 'fulfilled' ? scheduleResult.value : undefined));
                } else {
                    setTeamInfo(null);
                    warnings.push(t('team.infosLoadError'));
                }

                if (scheduleResult.status === 'fulfilled') {
                    setSchedule(normalizeTeamSchedule(scheduleResult.value, team, t, language));
                } else {
                    setSchedule([]);
                    warnings.push(t('team.scheduleLoadError'));
                }

                setTotalBalances(balancesResult.status === 'fulfilled' ? normalizeBalances(balancesResult.value, t) : []);

                if (balancesResult.status === 'rejected') warnings.push(t('team.balancesLoadError'));

                if (!hasLeagueContext) warnings.push(devOr(t, 'team.missingLeagueContext', 'errors.notAvailable'));

                setWarning(warnings.length > 0 ? warnings.join('\n') : null);
            } catch (loadError) {
                setError(describeApiError(loadError, t, 'team.loadError'));
            } finally {
                setLoading(false);
                finishRefresh();
            }
        }

        loadTeam().catch(() => undefined);
    }, [applyKnownTtr, hasLeagueContext, language, refreshTick, setTotalBalances, t, team, ttrWarningRef]);

    const isTeamPath = useCallback(
        (path: string) => path.startsWith('/api/teams/') && path.includes(`/${encodeURIComponent(team.teamId)}/`),
        [team.teamId],
    );

    // Pull to refresh: drop the cached paths of the team and read silently again (the load effect reacts to
    // refreshTick). The backend has caches of its own, pulling does not automatically cause myTT requests.
    const { refreshing, onRefresh } = usePullToRefresh(async () => {
        if (!team.teamId) return;

        const teamSegment = encodeURIComponent(team.teamId);

        await invalidateApiCache(`/api/teams/${teamSegment}/`);

        if (team.association && team.groupId) {
            await invalidateApiCache(
                `/api/teams/${encodeURIComponent(team.association)}/${encodeURIComponent(team.apiSeason)}/${encodeURIComponent(team.groupId)}/${teamSegment}/`,
            );
        }

        await new Promise<void>((resolve) => {
            const timeout = setTimeout(resolve, REFRESH_TIMEOUT_MS);

            refreshDoneRef.current = () => {
                clearTimeout(timeout);
                resolve();
            };

            silentRef.current = true;
            setRefreshTick((tick) => tick + 1);
        });
    });

    useApiUpdates(team.teamId ? isTeamPath : null, () => {
        silentRef.current = true;
        setRefreshTick((tick) => tick + 1);
    });

    const filteredSchedule = useMemo(() => filterScheduleByRound(schedule, roundFilter), [schedule, roundFilter]);
    const scheduleSummary = useMemo(() => buildScheduleSummary(schedule, team), [schedule, team]);
    const filteredScheduleSummary = useMemo(() => buildScheduleSummary(filteredSchedule, team), [filteredSchedule, team]);
    const currentBalances = useMemo(() => balancesByRound[roundFilter] ?? [], [balancesByRound, roundFilter]);
    const balanceSummary = useMemo(() => buildBalanceSummary(balancesByRound.gesamt), [balancesByRound]);
    const currentBalanceSummary = useMemo(() => buildBalanceSummary(currentBalances), [currentBalances]);

    const freshness = activeTab === 'lineup' ? playersFreshness : activeTab === 'balances' ? balancesFreshness : scheduleFreshness;

    // The association of the club only comes from where it surely belongs to the club (not the one of the
    // league), otherwise there would be a wrong logo and link instead of none.
    const clubOrganization = params.clubOrganization || undefined;
    const clubNumber = params.clubNumber || undefined;

    return {
        team,
        clubOrganization,
        clubNumber,
        clubLogoUrl: params.clubLogoUrl || undefined,
        canOpenClub: Boolean(clubOrganization && clubNumber),
        favorite,
        activeTab,
        setActiveTab,
        roundFilter,
        setRoundFilter,
        teamInfo,
        lineup,
        filteredSchedule,
        scheduleSummary,
        filteredScheduleSummary,
        currentBalances,
        balanceSummary,
        currentBalanceSummary,
        loading,
        roundLoading,
        error,
        warning,
        freshness,
        refreshing,
        onRefresh,
    };
}

export type TeamDetailsController = ReturnType<typeof useTeamDetails>;
