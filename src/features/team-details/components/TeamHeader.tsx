import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { ClubLogo } from '@/src/components/ClubLogo';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, font, typeStyles } from '@/src/theme/typography';
import { formatSeasonLong } from '@/src/utils/dates';
import type { TeamContext } from '../types';
import { styles, TEAM_LOGO_SIZE } from '../styles';

type TeamHeaderProps = {
    team: TeamContext;
    clubOrganization?: string;
    clubNumber?: string;
    clubLogoUrl?: string;
    onOpenLeague?: () => void;
    onOpenClub?: () => void;
};

const TITLE_SIZE = 28;
const TITLE_LINE_HEIGHT = 32;
const LINK_ICON_SIZE = 16;

function HeadLink({ label, icon, onPress }: { label: string; icon: 'chevron-forward' | 'home-outline'; onPress: () => void }) {
    const { colors } = useTheme();

    return (
        <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.headLink, { opacity: pressed ? 0.6 : 1 }]}>
            {icon === 'home-outline' ? <Ionicons name={icon} size={LINK_ICON_SIZE} color={colors.accentInk} /> : null}
            <Text style={[typeStyles.bodySm, font('600'), styles.headLinkText, { color: colors.accentInk }]} numberOfLines={1}>
                {label}
            </Text>
            {icon === 'chevron-forward' ? <Ionicons name={icon} size={LINK_ICON_SIZE} color={colors.accentInk} /> : null}
        </Pressable>
    );
}

/** Club logo, team name, and links to the league table and the club page. */
export function TeamHeader({ team, clubOrganization, clubNumber, clubLogoUrl, onOpenLeague, onOpenClub }: TeamHeaderProps) {
    const { colors } = useTheme();
    const { t } = useI18n();

    const season = t('leagues.seasonLabel', { season: formatSeasonLong(team.season) });
    const leagueLabel = [team.leagueTitle, season].filter(Boolean).join(' · ');

    return (
        <View style={styles.teamHead}>
            <ClubLogo
                organization={clubOrganization}
                clubNumber={clubNumber}
                uri={clubLogoUrl}
                size={TEAM_LOGO_SIZE}
                fallback={<Avatar icon="team" shape="square" size={TEAM_LOGO_SIZE} tone="accent" />}
            />

            <View style={styles.teamHeadText}>
                <Text
                    accessibilityRole="header"
                    style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}
                    numberOfLines={2}
                >
                    {team.teamName}
                </Text>

                {onOpenLeague ? (
                    <HeadLink label={`${leagueLabel} · ${t('team.openLeagueDetails')}`} icon="chevron-forward" onPress={onOpenLeague} />
                ) : (
                    <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={1}>
                        {leagueLabel}
                    </Text>
                )}

                {onOpenClub ? <HeadLink label={t('team.openClub')} icon="home-outline" onPress={onOpenClub} /> : null}
            </View>
        </View>
    );
}
