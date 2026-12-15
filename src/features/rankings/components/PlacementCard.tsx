import { Ionicons } from '@expo/vector-icons';
import { Fragment, type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { Card } from '@/src/components/Card';
import { DataFreshness } from '@/src/components/DataFreshness';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, numeralText, typeStyles } from '@/src/theme/typography';
import type { AndroGender, AndroPlacementResponse, AndroRankingEntry } from '@/src/types/tttracker';
import { hapticSelection } from '@/src/utils/haptics';
import type { Freshness } from '@/src/utils/staleness';
import { styles } from '../styles';
import { formatRank, getRankColumnWidth } from '../utils';
import { RankingRow, RankingTableHeader } from './RankingTable';

type PlacementCardProps = {
  data: AndroPlacementResponse['data'] | null;
  // undefined: not checked yet, false: no own profile saved
  hasMe: boolean | undefined;
  loading: boolean;
  error: string | null;
  freshness: Freshness | null;
  gender: AndroGender;
  // Name of the player when it is not the own one (ranking opened from another profile).
  subjectName?: string;
  // Opened from another profile: expanded right away.
  initiallyExpanded?: boolean;
  // Only set when the player is in the list below (or can be).
  showInList?: { onPress: () => void; busy: boolean } | null;
  onRetry: () => void;
  onPressEntry: (entry: AndroRankingEntry) => void;
  onOpenSettings: () => void;
  onShowAllGenders: () => void;
};

const LINK_ICON_SIZE = 16;
const NOTE_ICON_SIZE = 18;
const CHEVRON_SIZE = 22;
const LINK_HIT_SLOP = 8;
const RANK_FONT_SIZE = 36;
// A long place ("Platz 123.456") shrinks a little instead of being cut off
const PLACEMENT_RANK_MIN_SCALE = 0.7;

function LinkButton({ icon, label, onPress, busy }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; busy?: boolean }) {
  const { colors } = useTheme();

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: Boolean(busy) }}
          disabled={busy}
          hitSlop={LINK_HIT_SLOP}
          onPress={() => {
            hapticSelection();
            onPress();
          }}
          style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        {busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Ionicons name={icon} size={LINK_ICON_SIZE} color={colors.accentInk} />}
        <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{label}</Text>
      </Pressable>
  );
}

function Note({ icon, text, action }: { icon: keyof typeof Ionicons.glyphMap; text: string; action?: ReactNode }) {
  const { colors } = useTheme();

  return (
      <View style={styles.placementNote}>
        <Ionicons name={icon} size={NOTE_ICON_SIZE} color={colors.inkMuted} />
        <View style={styles.placementNoteText}>
          <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{text}</Text>
          {action}
        </View>
      </View>
  );
}

/**
 * The own placement (or the one of the player from a profile) at the very top. It counts across Germany and only follows
 * the gender. A tap expands the neighbours, from there a link jumps to the row in the list when it is in it.
 */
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

  if (hasMe === false && !subjectName) {
    return (
        <Card>
          <Note
              icon="person-outline"
              text={t('rankings.placementNoMe')}
              action={<LinkButton icon="settings-outline" label={t('rankings.placementSetProfile')} onPress={onOpenSettings} />}
          />
        </Card>
    );
  }

  if (loading && !data) return <SkeletonList count={1} avatar={false} />;

  if (error && !data) {
    return <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: onRetry }} />;
  }

  if (!data || !data.found) {
    return (
        <Card>
          <Note
              icon="help-circle-outline"
              text={subjectName ? t('rankings.placementNotFoundOther', { name: subjectName }) : t('rankings.placementNotFound')}
          />
        </Card>
    );
  }

  if (!data.in_filter) {
    return (
        <Card>
          <Note
              icon="swap-horizontal-outline"
              text={subjectName ? t('rankings.placementNotInFilterOther', { name: subjectName }) : t('rankings.placementNotInFilter')}
              action={<LinkButton icon="people-outline" label={t('rankings.placementShowAll')} onPress={onShowAllGenders} />}
          />
        </Card>
    );
  }

  const title = subjectName ? t('rankings.placementTitleOf', { name: subjectName }) : t('rankings.placementTitle');
  const scope = t(`rankings.placementScope.${gender}`);

  const rankWidth = getRankColumnWidth(data.rows.map((row) => row.rank), language);

  return (
      <View style={[styles.placementCard, { backgroundColor: colors.accentSoft }]}>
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
            <Text style={[typeStyles.bodyStrong, { color: colors.accentInk }]} numberOfLines={1}>
              {title}
            </Text>

            <View style={styles.placementHeadTop}>
              <Text
                  style={[numeralText(RANK_FONT_SIZE), styles.placementRank, { color: colors.accentInk }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={PLACEMENT_RANK_MIN_SCALE}
              >
                {t('rankings.placementRank', { rank: formatRank(data.rank, language) })}
              </Text>
              {data.ttr !== null ? (
                  <Text style={[typeStyles.numMd, { color: colors.accentInk }]} numberOfLines={1}>
                    {`${t('rankings.columnTtr')} ${Math.round(data.ttr)}`}
                  </Text>
              ) : null}
            </View>

            <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={1}>
              {scope}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={CHEVRON_SIZE} color={colors.accentInk} />
        </Pressable>

        {expanded ? (
            <View style={[styles.placementRows, { backgroundColor: colors.surface, borderTopColor: colors.line }]}>
              {data.rows.length > 0 ? <RankingTableHeader rankWidth={rankWidth} /> : null}

              {data.rows.map((row, index) => (
                  <Fragment key={`${row.entry.person_id ?? 'row'}:${index}`}>
                    {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.line }]} /> : null}
                    <RankingRow
                        rank={row.rank}
                        entry={row.entry}
                        highlighted={row.is_self}
                        rankWidth={rankWidth}
                        onPress={row.entry.person_id ? () => onPressEntry(row.entry) : undefined}
                    />
                  </Fragment>
              ))}

              {data.beyond_limit ? <Note icon="information-circle-outline" text={t('rankings.placementBeyondLimit')} /> : null}

              {showInList || freshness ? (
              <View style={[styles.placementActions, { borderTopColor: colors.line }]}>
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
