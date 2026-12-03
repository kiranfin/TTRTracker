import { Ionicons } from '@expo/vector-icons';
import { Fragment } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { DataFreshness } from '@/src/components/DataFreshness';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { AndroPlacementResponse, AndroRankingEntry } from '@/src/types/tttracker';
import type { Freshness } from '@/src/utils/staleness';
import { styles } from '../styles';
import { formatRank } from '../utils';
import { RankingRow, RankingTableHeader } from './RankingTable';

type PlacementSectionProps = {
  data: AndroPlacementResponse['data'] | null;
  // undefined: noch nicht geprüft, false: kein Ich Profil gespeichert
  hasMe: boolean | undefined;
  loading: boolean;
  error: string | null;
  freshness: Freshness | null;
  // Ein Verbands oder Altersfilter ist aktiv: die Platzierung zählt trotzdem in ganz Deutschland.
  narrowed: boolean;
  // Name des Spielers, wenn es nicht der eigene ist (Rangliste aus einem fremden Profil).
  subjectName?: string;
  onRetry: () => void;
  onPressEntry: (entry: AndroRankingEntry) => void;
};

function Note({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.placementNote, { flexDirection: 'row', alignItems: 'flex-start', gap: 8 }]}>
        <Ionicons name={icon} size={16} color={colors.mutedText} style={{ marginTop: 1 }} />
        <Text style={[typography.meta, { flex: 1, color: colors.mutedText }]}>{text}</Text>
      </View>
  );
}

// "Meine Platzierung": die Zeilen um den eigenen Platz in der deutschen Rangliste (Geschlechtsfilter von oben).
export function PlacementSection({
                                   data,
                                   hasMe,
                                   loading,
                                   error,
                                   freshness,
                                   narrowed,
                                   subjectName,
                                   onRetry,
                                   onPressEntry,
                                 }: PlacementSectionProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  const meta = data?.rank ? t('rankings.placementRank', { rank: formatRank(data.rank, language) }) : undefined;

  let body;

  if (hasMe === false) {
    body = <Note icon="person-outline" text={t('rankings.placementNoMe')} />;
  } else if (loading && !data) {
    body = <SkeletonList count={3} avatar={false} />;
  } else if (error && !data) {
    body = (
        <View style={styles.messageCard}>
          <Text style={[typography.body, { color: colors.destructive }]}>{error}</Text>
          <Button variant="secondary" icon="refresh-outline" onPress={onRetry}>
            {t('common.retry')}
          </Button>
        </View>
    );
  } else if (!data || !data.found) {
    body = (
        <Note
            icon="help-circle-outline"
            text={subjectName ? t('rankings.placementNotFoundOther', { name: subjectName }) : t('rankings.placementNotFound')}
        />
    );
  } else if (!data.in_filter) {
    body = (
        <Note
            icon="swap-horizontal-outline"
            text={subjectName ? t('rankings.placementNotInFilterOther', { name: subjectName }) : t('rankings.placementNotInFilter')}
        />
    );
  } else {
    body = (
        <>
          <RankingTableHeader />

          {data.rows.map((row, index) => (
              <Fragment key={`${row.entry.person_id ?? 'row'}:${index}`}>
                {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
                <RankingRow
                    rank={row.rank}
                    entry={row.entry}
                    highlighted={row.is_self}
                    onPress={row.entry.person_id && !row.is_self ? () => onPressEntry(row.entry) : undefined}
                />
              </Fragment>
          ))}

          {data.beyond_limit ? <Note icon="information-circle-outline" text={t('rankings.placementBeyondLimit')} /> : null}
        </>
    );
  }

  return (
      <View style={styles.section}>
        <SectionHeader variant="label" title={subjectName ? t('rankings.placementTitleOf', { name: subjectName }) : t('rankings.placementTitle')} meta={meta} />

        <View style={[styles.placementCard, { backgroundColor: colors.card, borderColor: colors.border }]}>{body}</View>

        {narrowed && hasMe !== false ? (
            <Text style={[typography.label, { color: colors.mutedText, paddingHorizontal: 4 }]}>
              {t('rankings.placementFilterNote')}
            </Text>
        ) : null}

        <DataFreshness freshness={freshness} />
      </View>
  );
}
