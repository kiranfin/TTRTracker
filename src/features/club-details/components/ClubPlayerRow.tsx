import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { ListRow } from '@/src/components/ListRow';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { ClubPlayer } from '../types';
import { hasLastYearNoGame } from '../utils';
import { styles } from '../styles';

const NO_GAME_ICON_SIZE = 16;
const TOP_RANKS = 3;

/** Place in the club (club_rank of the andro ranking) instead of an avatar. The first three are highlighted. */
function ClubRankTile({ rank }: { rank?: string }) {
    const { colors } = useTheme();
    const top = Number(rank) >= 1 && Number(rank) <= TOP_RANKS;

    return (
        <View style={[styles.rankTile, { backgroundColor: top ? colors.accentSoft : colors.surfaceSunken }]}>
            <Text style={[typeStyles.numRow, { color: top ? colors.accentInk : colors.ink }]} numberOfLines={1}>
                {rank ?? '–'}
            </Text>
        </View>
    );
}

/** One player of the club list with club place, team and league, TTR and a moon when he or she did not play last year. */
export function ClubPlayerRow({ player, fallbackRank }: { player: ClubPlayer; fallbackRank?: number }) {
    const { colors } = useTheme();

    const subtitle = [player.teamName, player.leagueName].filter(Boolean).join(' · ') || undefined;
    const noGameLastYear = hasLastYearNoGame(player.lastYearNoGame);
    const rank = player.rank ?? (fallbackRank !== undefined ? String(fallbackRank) : undefined);

    return (
        <ListRow
            leading={<ClubRankTile rank={rank} />}
            title={player.name}
            subtitle={subtitle}
            trailing={
                player.ttr || noGameLastYear ? (
                    <View style={styles.playerTrailing}>
                        {noGameLastYear ? <Ionicons name="moon-outline" size={NO_GAME_ICON_SIZE} color={colors.warning} /> : null}
                        {player.ttr ? <Text style={[typeStyles.numRow, { color: colors.ink }]}>{player.ttr}</Text> : null}
                    </View>
                ) : undefined
            }
            onPress={
                player.nuid
                    ? () =>
                        router.push({
                            pathname: '/player/[nuid]',
                            params: { nuid: player.nuid!, title: player.name },
                        })
                    : undefined
            }
        />
    );
}
