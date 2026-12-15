import { router } from 'expo-router';
import { Share } from 'react-native';
import { openClub } from '@/src/features/club-details/navigation';
import type { useI18n } from '@/src/i18n/I18nProvider';
import { buildShareUrl, withShareLink } from '@/src/utils/shareLinks';
import type { TeamContext } from './types';

type Translate = ReturnType<typeof useI18n>['t'];

/** Shares name, league and a link to the backend page (with the league context the team page needs). */
export function shareTeam(team: TeamContext, t: Translate) {
    const text = team.leagueTitle ? t('share.team', { name: team.teamName, league: team.leagueTitle }) : team.teamName;
    const url = team.teamId
        ? buildShareUrl('team', team.teamId, {
            n: team.teamName,
            l: team.leagueTitle,
            as: team.association,
            g: team.groupId,
            se: team.season,
            ls: team.leagueSlug,
        })
        : null;

    Share.share({ message: withShareLink(text, url) }).catch(() => undefined);
}

/** Opens the league page of the team. Does nothing without association and group. */
export function openTeamLeague(team: TeamContext, t: Translate) {
    if (!team.association || !team.groupId) return;

    router.push({
        pathname: '/league/[leagueKey]',
        params: {
            leagueKey: team.groupId,
            association: team.association,
            groupId: team.groupId,
            season: team.season,
            leagueSlug: team.leagueSlug,
            title: team.leagueTitle ?? t('team.leagueDetailsTitle'),
        },
    });
}

/** Opens the club page; the association only comes from where it surely belongs to the club. */
export function openTeamClub(organization: string | undefined, clubNumber: string | undefined, title?: string) {
    openClub({ organization, clubNumber, title });
}
