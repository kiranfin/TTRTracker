import { View } from 'react-native';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { styles } from '../styles';
import type { LeagueStanding, MyLeague } from '../types';
import { RankBadge } from './RankBadge';

type MyLeaguesSectionProps = {
  leagues: MyLeague[];
  getStanding: (league: MyLeague) => LeagueStanding | undefined;
  onOpen: (league: MyLeague) => void;
};

// "Deine Ligen": gemerkte Ligen und die Ligen der Mannschaften des gespeicherten Vereins.
export function MyLeaguesSection({ leagues, getStanding, onOpen }: MyLeaguesSectionProps) {
  const { t } = useI18n();

  if (leagues.length === 0) return null;

  const subtitleOf = (league: MyLeague, standing?: LeagueStanding) => {
    if (league.source === 'favorite') {
      return [t('leagues.favoriteLeague'), standing?.size ? t('leagues.teamCount', { count: standing.size }) : undefined]
          .filter(Boolean)
          .join(' · ');
    }

    return [league.teamName, standing?.points ? t('leagues.pointsValue', { points: standing.points }) : undefined]
        .filter(Boolean)
        .join(' · ');
  };

  return (
      <View style={styles.section}>
        <SectionHeader variant="label" title={t('leagues.myLeagues')} />

        <ListGroup>
          {leagues.map((league) => {
            const standing = getStanding(league);

            return (
                <ListRow
                    key={`${league.association}:${league.groupId}`}
                    leading={<RankBadge league={league} standing={standing} />}
                    title={league.title}
                    subtitle={subtitleOf(league, standing) || league.association}
                    onPress={() => onOpen(league)}
                />
            );
          })}
        </ListGroup>
      </View>
  );
}
