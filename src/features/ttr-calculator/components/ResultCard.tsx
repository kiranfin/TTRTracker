import { StyleSheet, Text } from 'react-native';
import { DeltaPill } from '@/src/components/Delta';
import { ScoreboardCard } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { numeralText, typeStyles } from '@/src/theme/typography';
import type { CalculatorResult } from '../useTtrCalculator';

const TOTAL_FONT_SIZE = 48;

/** The outcome of the calculation on the scoreboard: own TTR before and after, and the opponent when there is exactly one. */
export function ResultCard({ own, result }: { own: number; result: CalculatorResult }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
      <ScoreboardCard
          label={t('calculator.total')}
          labelRight={
            <Text style={[typeStyles.bodySm, { color: colors.boardMuted }]}>{t('calculator.totalGames', { won: result.won, games: result.games })}</Text>
          }
          stats={
            result.opponent
                ? [{ label: t('calculator.opponent'), value: `${result.opponent.before} → ${result.opponent.after}` }]
                : undefined
          }
      >
        <Text style={[styles.total, { color: colors.onBoard }]} numberOfLines={1} adjustsFontSizeToFit>
          {own} → {result.ownAfter}
        </Text>
        <DeltaPill value={result.ownDelta} onBoard />
      </ScoreboardCard>
  );
}

const styles = StyleSheet.create({
  total: {
    ...numeralText(TOTAL_FONT_SIZE),
    paddingBottom: space.half,
  },
});
