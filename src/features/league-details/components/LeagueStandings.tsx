import { normalizeTeamKey } from '@/src/utils/teamKey';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Card } from '@/src/components/Card';
import { ClubLogo } from '@/src/components/ClubLogo';
import { EmptyState } from '@/src/components/EmptyState';
import { LeagueTable, type LeagueTableRow, type LeagueTableZone } from '@/src/components/LeagueTable';
import { useI18n } from '@/src/i18n/I18nProvider';
import { clubForList } from '@/src/storage/clubLogos';
import type { MeClub } from '@/src/storage/meClub';
import type { TableRow } from '@/src/types/tttracker';
import type { LeagueInfo, PromotionState, TeamScheduleStats } from '../types';
import {
    formatTablePoints,
    getPromotionState,
    getTableRowKey,
    getTableStats,
    getTeamRouteId,
} from '../utils';
import { isOwnTeam } from '../ownTeam';

type LeagueStandingsProps = {
    rows: TableRow[];
    league: LeagueInfo;
    scheduleStatsByTeam: Map<string, TeamScheduleStats>;
    meClub: MeClub | null;
};

const LOGO_SIZE = 22;
const ZONE_BY_STATE: Record<PromotionState, LeagueTableZone | undefined> = {
    promotion: 'up',
    relegation: 'down',
    promotionPlayoff: 'playoff',
    relegationPlayoff: 'playoff',
    none: undefined,
};

/** "12:8" becomes "+4". Without a readable ratio the cell stays empty. */
function formatDiff(ratio: string) {
    const match = ratio.match(/(\d+)\s*:\s*(\d+)/);
    if (!match) return '–';

    const diff = Number(match[1]) - Number(match[2]);

    return diff > 0 ? `+${diff}` : diff < 0 ? `−${Math.abs(diff)}` : '0';
}

/** League standings card: the shared table with promotion zones, club logos, the own team highlighted and a tap into the team. */
export function LeagueStandings({ rows, league, scheduleStatsByTeam, meClub }: LeagueStandingsProps) {
    const { t } = useI18n();

    const { tableRows, ownId, sourceById } = useMemo(() => {
        const sources = new Map<string, { row: TableRow; teamName: string }>();
        let own: string | undefined;

        const mapped = rows.map((row, index): LeagueTableRow => {
            const stats = getTableStats(row, index, scheduleStatsByTeam.get(normalizeTeamKey(row.teamName)), t);
            const id = getTableRowKey(row, index);
            const clubOrg = clubForList(league.association, row.clubId).organization;

            sources.set(id, { row, teamName: stats.teamName });

            if (!own && isOwnTeam(row, stats.teamName, meClub)) own = id;

            return {
                id,
                rank: stats.position,
                team: stats.teamName,
                played: stats.games,
                diff: formatDiff(stats.ratio),
                points: formatTablePoints(stats.points),
                zone: ZONE_BY_STATE[getPromotionState(row)],
                leading: clubOrg ? <ClubLogo organization={clubOrg} clubNumber={row.clubId} size={LOGO_SIZE} fallback="blank" /> : undefined,
            };
        });

        return { tableRows: mapped, ownId: own, sourceById: sources };
    }, [league.association, meClub, rows, scheduleStatsByTeam, t]);

    if (rows.length === 0) {
        return <EmptyState icon="list-outline" title={t('league.noTable')} />;
    }

    function openTeam(tableRow: LeagueTableRow) {
        const source = sourceById.get(tableRow.id);

        if (!source) return;

        router.push({
            pathname: '/team/[teamId]',
            params: {
                teamId: getTeamRouteId(source.row, source.teamName),
                teamName: source.teamName,
                leagueTitle: league.title,
                season: league.season,
                association: league.association ?? '',
                groupId: league.groupId ?? '',
                leagueSlug: league.leagueSlug,
                clubOrganization: clubForList(league.association, source.row.clubId).organization ?? '',
                clubNumber: source.row.clubId ?? '',
            },
        });
    }

    return (
        <Card>
            <LeagueTable
                rows={tableRows}
                highlightId={ownId}
                onPressRow={openTeam}
                labels={{
                    team: t('league.teamShort'),
                    played: t('league.gamesShort'),
                    diff: t('league.diffShort'),
                    points: t('league.pointsShort'),
                    promotion: t('league.legendPromotion'),
                    relegation: t('league.legendRelegation'),
                    playoff: t('league.legendPlayoff'),
                }}
            />
        </Card>
    );
}
