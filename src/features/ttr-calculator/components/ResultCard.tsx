import { StyleSheet, Text } from 'react-native';
import { DeltaPill } from '@/src/components/Delta';
import { ScoreboardCard, useScoreboardColors } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { numeralText, typeStyles } from '@/src/theme/typography';
import type { CalculatorResult } from '../useTtrCalculator';

const TOTAL_FONT_SIZE = 48;

/** The outcome of the calculation on the scoreboard: own TTR before and after, and the opponent when there is exactly one. */
export function ResultCard({ own, result }: { own: number; result: CalculatorResult }) {
  const board = useScoreboardColors();
  const { t } = useI18n();

  return (
      <ScoreboardCard
          label={t('calculator.total')}
          labelRight={
            <Text style={[typeStyles.bodySm, { color: board.muted }]}>{t('calculator.totalGames', { won: result.won, games: result.games })}</Text>
          }
          stats={
            result.opponent
                ? [{ label: t('calculator.opponent'), value: `${result.opponent.before} → ${result.opponent.after}` }]
                : undefined
          }
      >
        <Text style={[styles.total, { color: board.number }]} numberOfLines={1} adjustsFontSizeToFit>
          {own} → {result.ownAfter}
        </Text>
        <DeltaPill value={result.ownDelta} />
      </ScoreboardCard>
  );
}

const styles = StyleSheet.create({
  total: {
    ...numeralText(TOTAL_FONT_SIZE),
    paddingBottom: space.half,
  },
});
