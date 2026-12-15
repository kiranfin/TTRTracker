import { openMatch } from '@/src/features/match-details/navigation';
import { Text, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ClubLogo } from '@/src/components/ClubLogo';
import { ListRow } from '@/src/components/ListRow';
import { MatchRow } from '@/src/components/MatchRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { Skeleton } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { clubForList } from '@/src/storage/clubLogos';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { formatShortWeekdayDate } from '@/src/utils/dates';
import type { HomeClubMatch } from '../types';
import { styles } from '../styles';

const LOGO_SIZE = 40;
const SKELETON_HEIGHT = 44;

function getOpenMatchHandler(match: HomeClubMatch) {
  if (!match.id || match.status === 'free') return undefined;

  return () => openMatch(match);
}

function normalizeName(value?: string | null) {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Home or away by the saved club name; undefined when unclear.
function getHomeSide(match: HomeClubMatch, clubName?: string | null) {
  const club = normalizeName(clubName);
  if (club.length < 3) return undefined;

  const home = normalizeName(match.homeTeam).includes(club);
  const away = normalizeName(match.awayTeam).includes(club);

  if (home === away) return undefined;
  return home;
}

type ClubCardProps = {
  clubName?: string | null;
  organization?: string;
  clubNumber?: string;
  hasSavedClub: boolean;
  upcoming: HomeClubMatch[];
  results: HomeClubMatch[];
  loading: boolean;
  error: string | null;
  onOpenClub: () => void;
  onOpenSearch: () => void;
};

type ClubMatchGroupProps = {
  title: string;
  matches: HomeClubMatch[];
  emptyText: string;
  // Results carry their date in the meta line, upcoming matches in the date block.
  showDateBlock: boolean;
  clubName?: string | null;
  organization?: string;
  clubNumber?: string;
  onOpenClub: () => void;
  divided?: boolean;
};

function ClubMatchGroup({
                          title,
                          matches,
                          emptyText,
                          showDateBlock,
                          clubName,
                          organization,
                          clubNumber,
                          onOpenClub,
                          divided,
                        }: ClubMatchGroupProps) {
  const { colors } = useTheme();
  const { language } = useI18n();

  return (
      <View style={divided ? [styles.groupDivider, { borderTopColor: colors.line }] : undefined}>
        <Text style={[typeStyles.overline, styles.groupLabel, { color: colors.inkMuted }]}>{title}</Text>

        {matches.length === 0 ? (
            <Text style={[typeStyles.body, styles.groupLabel, { color: colors.inkMuted }]}>{emptyText}</Text>
        ) : (
            matches.map((match, index) => {
              const homeSide = getHomeSide(match, clubName);

              return (
                  <MatchRow
                      key={`${match.id ?? 'no-id'}-${index}`}
                      homeTeam={match.homeTeam}
                      awayTeam={match.awayTeam}
                      homeScore={match.homeScore}
                      awayScore={match.awayScore}
                      homeClub={clubForList(match.association, match.homeClubId, { organization, clubNumber })}
                      awayClub={clubForList(match.association, match.awayClubId, { organization, clubNumber })}
                      status={match.status}
                      time={match.time}
                      date={showDateBlock ? match.date : undefined}
                      meta={
                        showDateBlock
                            ? match.leagueName
                            : [formatShortWeekdayDate(match.date, language), match.leagueName].filter(Boolean).join(' · ')
                      }
                      highlightTeam={homeSide === undefined ? undefined : homeSide ? match.homeTeam : match.awayTeam}
                      onPress={getOpenMatchHandler(match) ?? onOpenClub}
                  />
              );
            })
        )}
      </View>
  );
}

/** Club section: club row with a link to the club, then the next two matches and the last two results. */
export function ClubCard({
                           clubName,
                           organization,
                           clubNumber,
                           hasSavedClub,
                           upcoming,
                           results,
                           loading,
                           error,
                           onOpenClub,
                           onOpenSearch,
                         }: ClubCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  if (!hasSavedClub) {
    return (
        <Card style={styles.messageCard}>
          <View style={styles.messageText}>
            <Text style={[typeStyles.h4, { color: colors.ink }]}>{t('home.noClubTitle')}</Text>
            <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('home.noClubSubtitle')}</Text>
          </View>

          <Button variant="primary" icon="search-outline" onPress={onOpenSearch}>
            {t('home.searchClub')}
          </Button>
        </Card>
    );
  }

  return (
      <View style={styles.section}>
        <SectionHeader title={t('home.myClub')} />

        <Card style={styles.clubCard}>
          <ListRow
              leading={<ClubLogo organization={organization} clubNumber={clubNumber} size={LOGO_SIZE} />}
              title={clubName ?? t('entities.clubUnknown')}
              chevron={false}
              onPress={onOpenClub}
              trailing={
                <Text style={[typeStyles.body, font('600'), { color: colors.accentInk }]}>{t('home.toClub')}</Text>
              }
          />

          {loading ? (
              <View style={styles.inlineMessage}>
                <Skeleton height={SKELETON_HEIGHT} />
                <Skeleton height={SKELETON_HEIGHT} />
              </View>
          ) : error ? (
              <View style={styles.inlineMessage}>
                <Banner tone="error" title={error} />
              </View>
          ) : (
              <>
                <ClubMatchGroup
                    title={t('home.upcomingMatches')}
                    matches={upcoming}
                    emptyText={t('home.noUpcomingMatch')}
                    showDateBlock
                    clubName={clubName}
                    organization={organization}
                    clubNumber={clubNumber}
                    onOpenClub={onOpenClub}
                />
                <ClubMatchGroup
                    title={t('home.lastResults')}
                    matches={results}
                    emptyText={t('home.noRecentResults')}
                    showDateBlock={false}
                    clubName={clubName}
                    organization={organization}
                    clubNumber={clubNumber}
                    onOpenClub={onOpenClub}
                    divided
                />
              </>
          )}
        </Card>
      </View>
  );
}
