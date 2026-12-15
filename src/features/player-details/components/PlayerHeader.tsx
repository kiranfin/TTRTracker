import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Card } from '@/src/components/Card';
import { ClubLogo } from '@/src/components/ClubLogo';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatRank } from '@/src/features/rankings/utils';
import type { PlayerRanks } from '@/src/types/tttracker';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

type PlayerHeaderProps = {
  name: string;
  clubName?: string;
  clubOrganization?: string;
  clubNumber?: string;
  // Places in the rankings. Only set when the badge is switched on and the place is known.
  ranks?: PlayerRanks | null;
  loading: boolean;
  claimLoading?: boolean;
  onOpenClub?: () => void;
  onClaimProfile?: () => void;
  onShowInRanking?: () => void;
};

const AVATAR_SIZE = 64;
const CLUB_LOGO_SIZE = 20;
const ICON_SIZE = 16;
const HIT_SLOP = { top: 8, bottom: 8 };

/**
 * Avatar, name and club link, below them the rank badges that open a small panel with all places.
 * While no own profile is set, a hint link offers to make this player the own profile.
 */
export function PlayerHeader({
  name,
  clubName,
  clubOrganization,
  clubNumber,
  ranks,
  loading,
  claimLoading,
  onOpenClub,
  onClaimProfile,
  onShowInRanking,
}: PlayerHeaderProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const [ranksOpen, setRanksOpen] = useState(false);

  const rankRows = ranks
      ? [
        { label: t('player.rankGermany'), value: formatRank(ranks.germany, language), show: ranks.germany !== null },
        {
          label: t(ranks.gender === 'w' ? 'player.rankGermanyWomen' : 'player.rankGermanyMen'),
          value: formatRank(ranks.germanyGender, language),
          show: ranks.germanyGender !== null && ranks.gender !== null,
        },
        { label: t('player.rankWorld'), value: formatRank(ranks.world, language), show: ranks.world !== null },
        {
          label: t('player.rankClub'),
          value: ranks.clubSize > 0 ? t('player.rankClubOf', { rank: ranks.club ?? '–', size: ranks.clubSize }) : String(ranks.club ?? '–'),
          show: ranks.club !== null,
        },
      ].filter((row) => row.show)
      : [];

  const showRanks = !loading && ranks && ranks.germany !== null;

  return (
      <View style={styles.profileHead}>
        <View style={styles.profileIdentity}>
          <Avatar name={name} size={AVATAR_SIZE} tone="accent" />

          <View style={styles.profileIdentityText}>
            <Text accessibilityRole="header" style={[typeStyles.h2, { color: colors.ink }]} numberOfLines={2}>
              {name}
            </Text>

            <Pressable
                accessibilityRole="link"
                disabled={!onOpenClub}
                onPress={onOpenClub}
                hitSlop={HIT_SLOP}
                style={styles.clubLink}
            >
              <ClubLogo organization={clubOrganization} clubNumber={clubNumber} size={CLUB_LOGO_SIZE} fallback="none" />
              <Text
                  style={[typeStyles.bodySm, styles.clubLinkText, { color: onOpenClub ? colors.accentInk : colors.inkMuted }]}
                  numberOfLines={1}
              >
                {clubName ?? t('entities.clubUnknown')}
              </Text>
              {onOpenClub ? <Ionicons name="chevron-forward" size={ICON_SIZE} color={colors.accentInk} /> : null}
            </Pressable>
          </View>
        </View>

        {onClaimProfile ? (
            <Pressable
                accessibilityRole="button"
                disabled={claimLoading}
                onPress={onClaimProfile}
                hitSlop={HIT_SLOP}
                style={({ pressed }) => [styles.claimLink, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="person-outline" size={ICON_SIZE} color={colors.inkMuted} />
              <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{t('player.claimQuestion')}</Text>
              <Text style={[typeStyles.bodySm, styles.strong, { color: colors.accentInk }]}>{t('player.claimAction')}</Text>
              {claimLoading ? <ActivityIndicator size="small" color={colors.accent} /> : null}
            </Pressable>
        ) : null}

        {showRanks ? (
            <View style={styles.badgeRow}>
              <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('player.rankBadgeLabel', { rank: formatRank(ranks.germany, language) })}
                  accessibilityState={{ expanded: ranksOpen }}
                  onPress={() => setRanksOpen((open) => !open)}
                  hitSlop={HIT_SLOP}
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
              >
                <Badge tone="accent" icon={ranksOpen ? 'chevron-up' : 'podium-outline'}>
                  {t('player.rankBadge', { rank: formatRank(ranks.germany, language) })}
                </Badge>
              </Pressable>

              {ranks.club !== null && ranks.clubSize > 0 ? (
                  <Badge>{`${t('player.rankClub')} ${t('player.rankClubOf', { rank: ranks.club, size: ranks.clubSize })}`}</Badge>
              ) : null}
            </View>
        ) : null}

        {!loading && ranksOpen && rankRows.length > 0 ? (
            <Card style={styles.rankPanel}>
              {rankRows.map((row) => (
                  <View key={row.label} style={styles.rankPanelRow}>
                    <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{row.label}</Text>
                    <Text style={[typeStyles.numRow, { color: colors.ink }]}>{row.value}</Text>
                  </View>
              ))}

              {onShowInRanking ? (
                  <Pressable
                      accessibilityRole="link"
                      onPress={onShowInRanking}
                      hitSlop={HIT_SLOP}
                      style={({ pressed }) => [styles.rankPanelLink, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[typeStyles.bodySm, styles.strong, { color: colors.accentInk }]}>{t('player.rankShowInRanking')}</Text>
                    <Ionicons name="chevron-forward" size={ICON_SIZE} color={colors.accentInk} />
                  </Pressable>
              ) : null}
            </Card>
        ) : null}
      </View>
  );
}
