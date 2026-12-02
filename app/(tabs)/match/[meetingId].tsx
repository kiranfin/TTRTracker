import { RefreshControl, ScrollView, Text } from 'react-native';
import { DataFreshness } from '@/src/components/DataFreshness';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { HeaderIconButton, ScreenHeader } from '@/src/components/ScreenHeader';
import { useContactActions } from '@/src/hooks/useContactActions';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { InfoPill, MatchHero, MatchSection, TeamStrengthCard } from '../../../src/features/match-details/components';
import { styles } from '../../../src/features/match-details/styles';
import { useMatchDetails } from '../../../src/features/match-details/hooks/useMatchDetails';
import { SkeletonList } from '@/src/components/SkeletonRow';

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
    lines,
    singles,
    doubles,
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
    summaryParts,
    shareMatch,
    startText,
    location,
    statusText,
  } = useMatchDetails();
  const { openContact, contactSheet } = useContactActions();

  return (
      <Screen>
        <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        >
          <ScreenHeader
              title={t('match.detailsTitle')}
              right={
                meeting ? <HeaderIconButton icon="share-outline" accessibilityLabel={t('share.action')} onPress={shareMatch} /> : undefined
              }
          />

          <MatchHero
              homeTeam={homeTeam}
              awayTeam={awayTeam}
              score={mainScore}
              status={statusText}
              homeWon={homeWon}
              awayWon={awayWon}
              homeLink={homeTeamLink}
              awayLink={awayTeamLink}
              homeClub={homeClub}
              awayClub={awayClub}
              onOpenTeam={openTeam}
              meta={[startText, meeting?.group_name].filter(Boolean).join(' · ') || undefined}
              summary={summaryParts}
          />

          {!loading && !error && location ? (
              <InfoPill
                  icon="location-outline"
                  text={location.text}
                  onPress={() => openContact({ kind: 'address', title: location.address.name ?? location.text, address: location.address })}
              />
          ) : null}

          {!loading && !error ? <DataFreshness freshness={freshness} /> : null}

          {loading ? <SkeletonList count={3} /> : null}

          {!loading && !error && preview ? <TeamStrengthCard preview={preview} homeTeam={homeTeam} awayTeam={awayTeam} /> : null}

          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

          {!loading && !error && !showLineup ? (
              <EmptyState icon="people-outline" title={t('match.lineupPending')} />
          ) : null}

          {!loading && !error && showLineup && lines.length === 0 ? (
              <EmptyState icon="analytics-outline" title={t('match.noLines')} subtitle={t('match.noLinesSubtitle')} />
          ) : null}

          {!loading && !error && showLineup && doubles.length > 0 ? <MatchSection title={t('match.doublesMatches')} rows={doubles} homeClub={homeClub} awayClub={awayClub} /> : null}
          {!loading && !error && showLineup && singles.length > 0 ? <MatchSection title={t('match.singlesMatches')} rows={singles} homeClub={homeClub} awayClub={awayClub} collapseAfter={6} /> : null}
        </ScrollView>

        {contactSheet}
      </Screen>
  );
}
