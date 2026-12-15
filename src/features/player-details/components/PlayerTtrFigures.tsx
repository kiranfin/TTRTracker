import { Text, View } from 'react-native';
import { useScoreboardColors, type ScoreboardTone } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { getBestValueRemaining, getQttrGap } from '../figures';
import { styles } from '../styles';

/** The figures below the TTR. Missing values leave their part out. */
export type PlayerTtrFiguresData = {
  qTtr?: number;
  maxTtr?: number;
  // Month of the best value, e.g. "Mär 2026"
  maxDateLabel?: string;
  wins: number;
  losses: number;
  // Share of wins in percent
  winRate?: number;
};

type PlayerTtrFiguresProps = PlayerTtrFiguresData & {
  ttr?: number;
  tone: ScoreboardTone;
};

type FigureProps = { label: string; value: string; helper?: string; muted: string; divided?: boolean; line: string };

function Figure({ label, value, helper, muted, divided, line }: FigureProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.figure, divided ? [styles.figureDivided, { borderLeftColor: line }] : styles.figureFirst]}>
      <Text style={[typeStyles.caption, font('600'), { color: muted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[typeStyles.numMd, { color: colors.ink }]} numberOfLines={1}>
        {value}
      </Text>
      {helper ? (
        <Text style={[typeStyles.caption, { color: muted }]} numberOfLines={1}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Inside the TTR card on the profile: Q-TTR and best value side by side between hairlines, each with its distance
 * to the TTR, and the record as a bar of wins and losses.
 */
export function PlayerTtrFigures({ ttr, qTtr, maxTtr, maxDateLabel, wins, losses, winRate, tone }: PlayerTtrFiguresProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const board = useScoreboardColors(tone);

  const qGap = ttr !== undefined && qTtr !== undefined ? getQttrGap(ttr, qTtr) : null;
  const qHelper = qGap
    ? qGap.kind === 'equal'
      ? t('player.qttrEqual')
      : t(qGap.kind === 'below' ? 'player.qttrBelow' : 'player.qttrAbove', { n: qGap.points })
    : undefined;

  const remaining = ttr !== undefined && maxTtr !== undefined ? getBestValueRemaining(ttr, maxTtr) : null;
  const bestHelper = [
    remaining === null ? null : remaining > 0 ? t('player.bestRemaining', { n: remaining }) : t('player.bestReached'),
    maxDateLabel,
  ]
    .filter(Boolean)
    .join(', ');

  const showPair = qTtr !== undefined || maxTtr !== undefined;
  const showRecord = wins + losses > 0;

  if (!showPair && !showRecord) return null;

  return (
    <View style={styles.figures}>
      {showPair ? (
        <View style={[styles.figurePair, { borderColor: board.line }]}>
          <Figure label={t('home.qTtr')} value={qTtr !== undefined ? String(qTtr) : '–'} helper={qHelper} muted={board.muted} line={board.line} />
          <Figure
            label={t('home.bestValue')}
            value={maxTtr !== undefined ? String(maxTtr) : '–'}
            helper={bestHelper || undefined}
            muted={board.muted}
            line={board.line}
            divided
          />
        </View>
      ) : null}

      {showRecord ? (
        <View style={styles.record}>
          <View style={styles.recordHead}>
            <Text style={[typeStyles.bodySm, font('600'), { color: board.muted }]}>{t('player.record')}</Text>
            <Text style={[typeStyles.bodySm, font('600'), { color: colors.ink }]} numberOfLines={1}>
              {t('player.recordWinsLosses', { wins, losses })}
            </Text>
          </View>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('player.recordBarLabel', { wins, losses })}
            style={styles.recordBar}
          >
            {wins > 0 ? <View style={[styles.recordPart, { flex: wins, backgroundColor: colors.accent }]} /> : null}
            {losses > 0 ? <View style={[styles.recordPart, { flex: losses, backgroundColor: board.track }]} /> : null}
          </View>
          {winRate !== undefined ? (
            <Text style={[typeStyles.caption, { color: board.muted }]}>{t('player.winsPercent', { value: Math.round(winRate) })}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
