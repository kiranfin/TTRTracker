import { Text, View } from 'react-native';
import { Card } from '@/src/components/Card';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { PlayerComparisonData } from '../types';
import { formatChange, ratingChangeRange } from '@/src/utils/ttr';
import { getWinChance } from '../utils';
import { styles } from '../styles';

/** Expected chance to win from the TTR difference, as a two colored bar. */
export function WinChanceCard({ comparison }: { comparison: PlayerComparisonData }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const leftTtr = comparison.left.ratings?.currentTtr;
  const rightTtr = comparison.right.ratings?.currentTtr;
  const chance = getWinChance(leftTtr, rightTtr);
  const difference = typeof leftTtr === 'number' && typeof rightTtr === 'number' ? Math.abs(leftTtr - rightTtr) : undefined;

  return (
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={[typeStyles.h5, { color: colors.ink }]}>{t('compare.winChance')}</Text>
          {difference !== undefined ? (
              <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>
                {t('compare.differenceShort', { value: difference })}
              </Text>
          ) : null}
        </View>

        {chance ? (
            <>
              <View style={styles.chanceLabels}>
                <Text style={[typeStyles.numLg, { color: colors.accentInk }]}>{Math.round(chance.left * 100)} %</Text>
                <Text style={[typeStyles.numLg, { color: colors.rival }]}>{Math.round(chance.right * 100)} %</Text>
              </View>

              <View style={styles.chanceTrack}>
                <View style={[styles.chanceSegment, { flex: chance.left, backgroundColor: colors.accent }]} />
                <View style={[styles.chanceSegment, { flex: chance.right, backgroundColor: colors.rival }]} />
              </View>

              {typeof leftTtr === 'number' && typeof rightTtr === 'number' ? (
                  <View style={styles.chanceLabels}>
                    <ChangeText own={leftTtr} opponent={rightTtr} />
                    <ChangeText own={rightTtr} opponent={leftTtr} />
                  </View>
              ) : null}

              <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('compare.winChanceHint')}</Text>

              {comparison.comparison?.sameClub ? (
                  <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('compare.sameClub')}</Text>
              ) : null}
            </>
        ) : (
            <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('compare.noQuote')}</Text>
        )}
      </Card>
  );
}

// Points change for one player on a win and on a loss.
function ChangeText({ own, opponent }: { own: number; opponent: number }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const range = ratingChangeRange(own, opponent);

  return (
      <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
        {t('compare.changeIfWin', { value: formatChange(range.win) })} · {t('compare.changeIfLoss', { value: formatChange(range.loss) })}
      </Text>
  );
}
