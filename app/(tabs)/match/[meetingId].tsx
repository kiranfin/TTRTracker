import { RefreshControl, ScrollView, View } from 'react-native';
import { Badge } from '@/src/components/Badge';
import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useMatchFollow } from '@/src/features/live-follow/useMatchFollow';
import { useContactActions } from '@/src/hooks/useContactActions';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { devOr } from '@/src/utils/errorText';
import { InfoPill, MatchHero, MatchSection, TeamStrengthCard } from '../../../src/features/match-details/components';
import { useMatchDetails } from '../../../src/features/match-details/hooks/useMatchDetails';
import { styles } from '../../../src/features/match-details/styles';

export default function MatchDetailsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();

  const {
    meeting,
    freshness,
    preview,
    loading,
    refreshing,
    refresh,
    error,
    singles,
    doubles,
    lines,
    homeTeam,
    awayTeam,
    mainScore,
    showLineup,
    homeWon,
    awayWon,
    homeTeamLink,
    awayTeamLink,
    homeClub,
    awayClub,
    openTeam,
    summaryStats,
    isLive,
    progress,
    timeline,
    shareMatch,
    calendarEvent,
    addToCalendar,
    startText,
    location,
    statusText,
    canFollow,
    followInput,
    autoFollow,
  } = useMatchDetails();
  const { openContact, contactSheet } = useContactActions();
  const follow = useMatchFollow({ input: followInput, canFollow, autoFollow });

  const ready = !loading && !error;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <ScreenHeader
          title={t('match.detailsTitle')}
          right={meeting ? <HeaderIconButton icon="share-outline" accessibilityLabel={t('share.action')} onPress={shareMatch} /> : undefined}
        />

        <MatchHero
          league={meeting?.group_name ?? undefined}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          score={mainScore}
          status={statusText}
          live={isLive}
          homeWon={homeWon}
          awayWon={awayWon}
          homeLink={homeTeamLink}
          awayLink={awayTeamLink}
          homeClub={homeClub}
          awayClub={awayClub}
          onOpenTeam={openTeam}
          stats={summaryStats}
          progress={showLineup && progress.total > 0 ? progress : null}
          timeline={showLineup ? timeline : null}
          freshness={ready ? freshness : null}
        />

        {ready && (follow.visible || calendarEvent) ? (
          <View style={styles.actions}>
            {follow.visible ? (
              <Button
                style={styles.action}
                variant={follow.following ? 'outline' : 'primary'}
                icon={follow.following ? 'notifications' : 'notifications-outline'}
                loading={follow.busy}
                onPress={() => {
                  follow.toggle().catch(() => undefined);
                }}
              >
                {follow.following ? t('liveFollow.stop') : t('liveFollow.start')}
              </Button>
            ) : null}
            {calendarEvent ? (
              <Button style={styles.action} variant="outline" icon="calendar-outline" onPress={() => void addToCalendar()}>
                {t('calendar.addMatch')}
              </Button>
            ) : null}
          </View>
        ) : null}

        {ready && (startText || location) ? (
          <View style={styles.facts}>
            {startText ? <Badge icon="calendar-outline">{startText}</Badge> : null}
            {location ? (
              <InfoPill
                icon="location-outline"
                text={location.text}
                onPress={() => openContact({ kind: 'address', title: location.address.name ?? location.text, address: location.address })}
              />
            ) : null}
          </View>
        ) : null}

        {loading ? <SkeletonList count={3} /> : null}

        {ready && preview ? <TeamStrengthCard preview={preview} homeTeam={homeTeam} awayTeam={awayTeam} /> : null}

        {error ? (
          <Banner
            tone="error"
            title={error}
            action={{
              label: t('common.retry'),
              onPress: () => {
                refresh().catch(() => undefined);
              },
            }}
          />
        ) : null}

        {ready && !showLineup ? <EmptyState icon="people-outline" title={t('match.lineupPending')} /> : null}

        {ready && showLineup && lines.length === 0 ? (
          <EmptyState icon="match" title={t('match.noLines')} subtitle={devOr(t, 'match.noLinesSubtitle', 'errors.noDetails')} />
        ) : null}

        {ready && showLineup && doubles.length > 0 ? (
          <MatchSection title={t('match.doublesMatches')} rows={doubles} live={isLive} homeClub={homeClub} awayClub={awayClub} />
        ) : null}
        {ready && showLineup && singles.length > 0 ? (
          <MatchSection title={t('match.singlesMatches')} rows={singles} live={isLive} homeClub={homeClub} awayClub={awayClub} />
        ) : null}
      </ScrollView>

      {contactSheet}
    </Screen>
  );
}
