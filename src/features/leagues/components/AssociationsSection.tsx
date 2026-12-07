import { Pressable, Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { LeagueAssociation } from '@/src/types/tttracker';
import { styles } from '../styles';
import { devOr } from '@/src/utils/errorText';

type AssociationsSectionProps = {
  associations: LeagueAssociation[];
  // Kürzel des Verbands des gespeicherten Vereins, er steht als eigene Zeile vor dem Raster.
  ownOrganization: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: (association: LeagueAssociation) => void;
};

function AssociationBadge({ shortName }: { shortName: string }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.associationBadge, { backgroundColor: colors.soft }]}>
        <Text style={[styles.associationBadgeText, { color: colors.text }]} numberOfLines={1}>
          {shortName.slice(0, 6)}
        </Text>
      </View>
  );
}

// "Verbände": der eigene Verband als Zeile, die übrigen als Raster aus drei Spalten.
export function AssociationsSection({ associations, ownOrganization, loading, error, onRetry, onOpen }: AssociationsSectionProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const own = ownOrganization ? associations.find((item) => item.association === ownOrganization) : undefined;
  const others = associations.filter((item) => item !== own);

  return (
      <View style={styles.section}>
        <SectionHeader variant="label" title={t('leagues.associations')} meta={t('leagues.drillHint')} />

        {loading ? <SkeletonList count={3} /> : null}

        {error ? (
            <Card style={styles.errorCard}>
              <Text style={[typography.body, { color: colors.destructive }]}>{error}</Text>
              <Button variant="secondary" icon="refresh-outline" onPress={onRetry}>
                {t('common.retry')}
              </Button>
            </Card>
        ) : null}

        {!loading && !error && associations.length === 0 ? (
            <EmptyState icon="map-outline" title={t('leagues.emptyTitle')} subtitle={devOr(t, 'leagues.emptySubtitle', 'errors.noData')} />
        ) : null}

        {!loading && !error && own ? (
            <ListGroup>
              <ListRow
                  leading={<AssociationBadge shortName={own.shortName} />}
                  title={own.name}
                  subtitle={t('leagues.ownAssociation')}
                  onPress={() => onOpen(own)}
              />
            </ListGroup>
        ) : null}

        {!loading && !error && others.length > 0 ? (
            <View style={styles.tileGrid}>
              {others.map((association) => (
                  <Pressable
                      key={association.id}
                      accessibilityRole="button"
                      accessibilityLabel={association.name}
                      onPress={() => onOpen(association)}
                      style={({ pressed }) => [
                        styles.tile,
                        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
                      ]}
                  >
                    <AssociationBadge shortName={association.shortName} />
                    <Text style={[typography.label, styles.tileName, { color: colors.mutedText }]} numberOfLines={2}>
                      {association.name}
                    </Text>
                  </Pressable>
              ))}
            </View>
        ) : null}
      </View>
  );
}
