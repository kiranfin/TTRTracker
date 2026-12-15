import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Card } from '@/src/components/Card';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { PlayerComparisonData } from '../types';
import { formatPercent, getPlayerName, isFiniteNumber } from '../utils';
import { styles } from '../styles';

const MESSAGE_ICON_SIZE = 22;

/** Direct duels: the record in the side colors and below it the win rate of each player. */
export function HeadToHeadSection({ comparison }: { comparison: PlayerComparisonData }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const headToHead = comparison.headToHead;
  const itemCount = headToHead?.stats?.itemCount ?? 0;
  const parsedItemCount = headToHead?.stats?.parsedItemCount ?? 0;
  const leftWins = headToHead?.stats?.leftWins ?? 0;
  const rightWins = headToHead?.stats?.rightWins ?? 0;
  const draws = headToHead?.stats?.draws ?? 0;
  const hasDuels = Boolean(headToHead?.available) && parsedItemCount > 0;

  const rate = (value?: number | null) => (isFiniteNumber(value) ? formatPercent(value * 100) : '–');

  return (
      <View style={styles.section}>
        <SectionHeader title={t('compare.headToHead')} />

        <Card style={styles.card}>
          {!headToHead?.available || (parsedItemCount <= 0 && itemCount <= 0) ? (
              <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('compare.noDirectDuels')}</Text>
          ) : parsedItemCount <= 0 ? (
              <View style={styles.message}>
                <Ionicons name="alert-circle-outline" size={MESSAGE_ICON_SIZE} color={colors.inkMuted} />
                <View style={styles.messageText}>
                  <Text style={[typeStyles.bodyStrong, { color: colors.ink }]}>
                    {t('compare.directMeetingsFound', { count: itemCount })}
                  </Text>
                  <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{t('compare.directMeetingsParseMissing')}</Text>
                </View>
              </View>
          ) : (
              <>
                {hasDuels ? (
                    <Text style={[typeStyles.numLg, styles.h2hRecord]}>
                      <Text style={{ color: colors.accentInk }}>{leftWins}</Text>
                      <Text style={{ color: colors.inkMuted }}>{' : '}</Text>
                      <Text style={{ color: colors.rival }}>{rightWins}</Text>
                    </Text>
                ) : null}

                <View style={styles.h2hRow}>
                  <View style={styles.h2hSide}>
                    <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
                      {getPlayerName(comparison.left, t)}
                    </Text>
                    <Text style={[typeStyles.numMd, { color: colors.accentInk }]}>{rate(headToHead?.stats?.leftWinRate)}</Text>
                  </View>

                  <View style={[styles.h2hSide, styles.h2hSideRight]}>
                    <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
                      {getPlayerName(comparison.right, t)}
                    </Text>
                    <Text style={[typeStyles.numMd, { color: colors.rival }]}>{rate(headToHead?.stats?.rightWinRate)}</Text>
                  </View>
                </View>

                <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
                  {draws > 0 ? `${t('compare.drawsCount', { count: draws })} · ` : ''}
                  {t('compare.matchesCount', { count: parsedItemCount })}
                </Text>

                {headToHead?.perspective?.note ? (
                    <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{headToHead.perspective.note}</Text>
                ) : null}
              </>
          )}
        </Card>
      </View>
  );
}
