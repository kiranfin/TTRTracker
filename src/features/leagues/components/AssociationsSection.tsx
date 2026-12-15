import { Text, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, typeStyles } from '@/src/theme/typography';
import type { LeagueAssociation } from '@/src/types/tttracker';
import { styles } from '../styles';
import { devOr } from '@/src/utils/errorText';

type AssociationsSectionProps = {
  associations: LeagueAssociation[];
  // Short name of the association of the saved club, it gets its own group above the others.
  ownOrganization: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: (association: LeagueAssociation) => void;
};

const BADGE_FONT_SIZE = 13;
const BADGE_MAX_CHARS = 5;

function AssociationBadge({ shortName }: { shortName: string }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.associationBadge, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[displayText(BADGE_FONT_SIZE, '700'), { color: colors.ink }]} numberOfLines={1}>
          {shortName.slice(0, BADGE_MAX_CHARS)}
        </Text>
      </View>
  );
}

function AssociationRows({ items, onOpen }: { items: LeagueAssociation[]; onOpen: (association: LeagueAssociation) => void }) {
  return (
      <ListGroup>
        {items.map((association) => (
            <ListRow
                key={association.id}
                leading={<AssociationBadge shortName={association.shortName} />}
                title={association.shortName || association.name}
                subtitle={association.shortName ? association.name : undefined}
                onPress={() => onOpen(association)}
            />
        ))}
      </ListGroup>
  );
}

/** "Associations": the own association as its own group, the others below it. */
export function AssociationsSection({ associations, ownOrganization, loading, error, onRetry, onOpen }: AssociationsSectionProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const own = ownOrganization ? associations.find((item) => item.association === ownOrganization) : undefined;
  const others = associations.filter((item) => item !== own);

  return (
      <View style={styles.section}>
        <SectionHeader title={t('leagues.associations')} meta={t('leagues.drillHint')} />

        {loading ? <SkeletonList count={3} /> : null}

        {error ? <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: onRetry }} /> : null}

        {!loading && !error && associations.length === 0 ? (
            <EmptyState icon="map-outline" title={t('leagues.emptyTitle')} subtitle={devOr(t, 'leagues.emptySubtitle', 'errors.noData')} />
        ) : null}

        {!loading && !error && own ? (
            <>
              <Text style={[typeStyles.overline, styles.groupLabel, { color: colors.inkMuted }]}>{t('leagues.ownAssociation')}</Text>
              <AssociationRows items={[own]} onOpen={onOpen} />
            </>
        ) : null}

        {!loading && !error && others.length > 0 ? (
            <>
              {own ? (
                  <Text style={[typeStyles.overline, styles.groupLabel, { color: colors.inkMuted }]}>{t('leagues.otherAssociations')}</Text>
              ) : null}
              <AssociationRows items={others} onOpen={onOpen} />
            </>
        ) : null}
      </View>
  );
}
