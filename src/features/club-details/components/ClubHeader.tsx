import { Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Badge } from '@/src/components/Badge';
import { Banner } from '@/src/components/Banner';
import { ClubLogo } from '@/src/components/ClubLogo';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, typeStyles } from '@/src/theme/typography';
import { formatAddress } from '@/src/utils/links';
import type { ClubAddress } from '../types';
import { CLUB_LOGO_SIZE, styles } from '../styles';

type ClubHeaderProps = {
  title: string;
  meta: string;
  organization?: string;
  clubNumber?: string;
  logoUrl?: string;
  foundationYear?: number;
  venue?: ClubAddress;
  venueCount: number;
  isMyClub?: boolean;
  claimLoading?: boolean;
  onOpenInfo?: () => void;
  onClaimClub?: () => void;
};

const TITLE_SIZE = 28;
const TITLE_LINE_HEIGHT = 32;

/**
 * Logo, name and region, badges for "my club" and the founding year, and the venue as a row that opens the club
 * info. While no own club is set, a hint offers to set this one, like on the player profile.
 */
export function ClubHeader({
  title,
  meta,
  organization,
  clubNumber,
  logoUrl,
  foundationYear,
  venue,
  venueCount,
  isMyClub,
  claimLoading,
  onOpenInfo,
  onClaimClub,
}: ClubHeaderProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const venueTitle = venue ? venue.name ?? venue.city : undefined;
  const venueSubtitle = venue
      ? [t('club.venue'), formatAddress(venue), venueCount > 1 ? `+${venueCount - 1}` : undefined].filter(Boolean).join(' · ')
      : undefined;

  return (
      <View style={styles.clubHead}>
        <View style={styles.clubIdentity}>
          <ClubLogo organization={organization} clubNumber={clubNumber} uri={logoUrl} trustUri size={CLUB_LOGO_SIZE} />

          <View style={styles.clubHeadText}>
            <Text
                accessibilityRole="header"
                style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}
                numberOfLines={2}
            >
              {title}
            </Text>

            {meta ? (
                <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={1}>
                  {meta}
                </Text>
            ) : null}
          </View>
        </View>

        {isMyClub || foundationYear ? (
            <View style={styles.badgeRow}>
              {isMyClub ? <Badge tone="accent" icon="home">{t('club.myClub')}</Badge> : null}
              {foundationYear ? <Badge>{t('club.foundedValue', { year: foundationYear })}</Badge> : null}
            </View>
        ) : null}

        {venueTitle ? (
            <ListGroup>
              <ListRow
                  leading={<Avatar icon="location-outline" tone="neutral" />}
                  title={venueTitle}
                  subtitle={venueSubtitle}
                  accessibilityLabel={t('club.venueA11y', { venue: venueTitle })}
                  onPress={onOpenInfo}
              />
            </ListGroup>
        ) : null}

        {onClaimClub ? (
            <Banner
                tone="info"
                title={t('club.claimQuestion')}
                action={{ label: t('club.claimAction'), onPress: () => { if (!claimLoading) onClaimClub(); } }}
            />
        ) : null}
      </View>
  );
}
