import { Ionicons } from '@expo/vector-icons';
import { Fragment, type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { DataFreshness } from '@/src/components/DataFreshness';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeric, typography } from '@/src/theme/typography';
import type { AndroGender, AndroPlacementResponse, AndroRankingEntry } from '@/src/types/tttracker';
import { hapticSelection } from '@/src/utils/haptics';
import type { Freshness } from '@/src/utils/staleness';
import { styles } from '../styles';
import { formatRank } from '../utils';
import { RankingRow, RankingTableHeader } from './RankingTable';

type PlacementCardProps = {
  data: AndroPlacementResponse['data'] | null;
  // undefined: noch nicht geprüft, false: kein Ich Profil gespeichert
  hasMe: boolean | undefined;
  loading: boolean;
  error: string | null;
  freshness: Freshness | null;
  gender: AndroGender;
  // Name des Spielers, wenn es nicht der eigene ist (Rangliste aus einem fremden Profil).
  subjectName?: string;
  // Aus einem fremden Profil geöffnet: gleich aufgeklappt.
  initiallyExpanded?: boolean;
  // Nur gesetzt, wenn der Spieler in der Liste darunter steht (oder stehen kann).
  showInList?: { onPress: () => void; busy: boolean } | null;
  onRetry: () => void;
  onPressEntry: (entry: AndroRankingEntry) => void;
  onOpenSettings: () => void;
  onShowAllGenders: () => void;
};

function LinkButton({ icon, label, onPress, busy }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; busy?: boolean }) {
  const { colors } = useTheme();

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: Boolean(busy) }}
          disabled={busy}
          hitSlop={8}
          onPress={() => {
            hapticSelection();
            onPress();
          }}
          style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name={icon} size={16} color={colors.primary} />}
        <Text style={[typography.metaStrong, { color: colors.primary }]}>{label}</Text>
      </Pressable>
  );
}

function Note({ icon, text, action }: { icon: keyof typeof Ionicons.glyphMap; text: string; action?: ReactNode }) {
  const { colors } = useTheme();

  return (
      <View style={styles.placementNote}>
        <Ionicons name={icon} size={18} color={colors.mutedText} style={{ marginTop: 1 }} />
        <View style={{ flex: 1, gap: 6, alignItems: 'flex-start' }}>
          <Text style={[typography.meta, { color: colors.mutedText }]}>{text}</Text>
          {action}
        </View>
      </View>
  );
}

// Die eigene Platzierung (oder die des Spielers aus dem Profil) ganz oben. Sie zählt in ganz Deutschland und folgt
// nur dem Geschlecht. Ein Tipp klappt die Nachbarn auf, von dort geht es zur Zeile in der Liste, wenn sie drin ist.
export function PlacementCard({
                                data,
                                hasMe,
                                loading,
                                error,
                                freshness,
                                gender,
                                subjectName,
                                initiallyExpanded = false,
                                showInList,
                                onRetry,
                                onPressEntry,
                                onOpenSettings,
                                onShowAllGenders,
                              }: PlacementCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const [expanded, setExpanded] = useState(initiallyExpanded);

  useEffect(() => {
    if (initiallyExpanded) setExpanded(true);
  }, [initiallyExpanded]);

  const plainCard = [styles.placementCard, { backgroundColor: colors.card, borderColor: colors.border }];

  if (hasMe === false && !subjectName) {
    return (
        <View style={plainCard}>
          <Note
              icon="person-outline"
              text={t('rankings.placementNoMe')}
              action={<LinkButton icon="settings-outline" label={t('rankings.placementSetProfile')} onPress={onOpenSettings} />}
          />
        </View>
    );
  }

  if (loading && !data) return <SkeletonList count={1} avatar={false} />;

  if (error && !data) {
    return (
        <View style={[plainCard, styles.messageCard]}>
          <Text style={[typography.body, { color: colors.destructive }]}>{error}</Text>
          <Button variant="secondary" icon="refresh-outline" onPress={onRetry}>
            {t('common.retry')}
          </Button>
        </View>
    );
  }

  if (!data || !data.found) {
    return (
        <View style={plainCard}>
          <Note
              icon="help-circle-outline"
              text={subjectName ? t('rankings.placementNotFoundOther', { name: subjectName }) : t('rankings.placementNotFound')}
          />
        </View>
    );
  }

  if (!data.in_filter) {
    return (
        <View style={plainCard}>
          <Note
              icon="swap-horizontal-outline"
              text={subjectName ? t('rankings.placementNotInFilterOther', { name: subjectName }) : t('rankings.placementNotInFilter')}
              action={<LinkButton icon="people-outline" label={t('rankings.placementShowAll')} onPress={onShowAllGenders} />}
          />
        </View>
    );
  }

  const title = subjectName ? t('rankings.placementTitleOf', { name: subjectName }) : t('rankings.placementTitle');
  const scope = t(`rankings.placementScope.${gender}`);
  const details = data.ttr !== null ? `${scope}, ${t('rankings.columnTtr')} ${Math.round(data.ttr)}` : scope;

  return (
      <View style={[styles.placementCard, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityHint={t(expanded ? 'rankings.placementCollapse' : 'rankings.placementExpand')}
            onPress={() => {
              hapticSelection();
              setExpanded((current) => !current);
            }}
            style={({ pressed }) => [styles.placementHead, { opacity: pressed ? 0.75 : 1 }]}
        >
          <View style={styles.placementHeadText}>
            <Text style={[typography.label, { color: colors.primary }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[numeric.large, { color: colors.text }]} numberOfLines={1}>
              {t('rankings.placementRank', { rank: formatRank(data.rank, language) })}
            </Text>
            <Text style={[typography.meta, { color: colors.mutedText }]} numberOfLines={1}>
              {details}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.primary} />
        </Pressable>

        {expanded ? (
            <View style={[styles.placementRows, { backgroundColor: colors.card, borderTopColor: colors.primarySoftBorder }]}>
              {data.rows.length > 0 ? <RankingTableHeader /> : null}

              {data.rows.map((row, index) => (
                  <Fragment key={`${row.entry.person_id ?? 'row'}:${index}`}>
                    {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
                    <RankingRow
                        rank={row.rank}
                        entry={row.entry}
                        highlighted={row.is_self}
                        onPress={row.entry.person_id ? () => onPressEntry(row.entry) : undefined}
                    />
                  </Fragment>
              ))}

              {data.beyond_limit ? <Note icon="information-circle-outline" text={t('rankings.placementBeyondLimit')} /> : null}

              {showInList || freshness ? (
              <View style={[styles.placementActions, { borderTopWidth: 1, borderTopColor: colors.border }]}>
                {showInList ? (
                    <LinkButton
                        icon="list-outline"
                        label={t('rankings.showInList')}
                        busy={showInList.busy}
                        onPress={showInList.onPress}
                    />
                ) : null}
                <DataFreshness freshness={freshness} />
              </View>
              ) : null}
            </View>
        ) : null}
      </View>
  );
}
