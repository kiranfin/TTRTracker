import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/src/components/AppIcon';
import { useScoreboardColors } from '@/src/components/ScoreboardCard';
import { SectionHeader } from '@/src/components/SectionHeader';
import type { MyRanks } from '@/src/features/rankings/types';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { getRankingsCardContent, type RankingsFigure } from '../rankingsCard';
import { styles } from '../styles';

// Safety net so even "1.234.567" stays on one line on narrow phones
const HERO_MIN_SCALE = 0.6;
const FIGURE_MIN_SCALE = 0.75;
const HEADER_ICON_SIZE = 18;

type RankingsCardProps = {
  ranks: MyRanks | null;
  // false: no own player is picked, so the card explains where to pick one
  hasMe?: boolean;
};

type FigureProps = { figure: RankingsFigure; divided: boolean; line: string; muted: string };

function Figure({ figure, divided, line, muted }: FigureProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.rankingsFigure, divided && [styles.rankingsFigureDivided, { borderLeftColor: line }]]}>
      <Text style={[typeStyles.caption, font('600'), { color: muted }]} numberOfLines={1}>
        {figure.label}
      </Text>
      <Text style={[typeStyles.numMd, { color: colors.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={FIGURE_MIN_SCALE}>
        {figure.value}
        {figure.suffix ? <Text style={[typeStyles.bodySm, font('500'), { color: muted }]}>{` ${figure.suffix}`}</Text> : null}
      </Text>
    </View>
  );
}

/**
 * "Rankings" section at the top of the leagues tab: one accent tinted card that leads to the Andro ranking. With an
 * own player it shows the widest place big and the other places small between hairlines, otherwise a short hint.
 */
export function RankingsCard({ ranks, hasMe }: RankingsCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const board = useScoreboardColors('accent');
  const content = ranks ? getRankingsCardContent(ranks, t, language) : null;
  const hasPlaces = Boolean(content && (content.hero || content.figures.length > 0));

  return (
      <View style={styles.section}>
        <SectionHeader title={t('leagues.rankingsTitle')} />

        <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('leagues.rankingsAndro')}
            onPress={() => router.push('/rankings')}
            style={({ pressed }) => [
              styles.rankingsCard,
              { backgroundColor: board.surface, borderColor: board.line },
              pressed && styles.rankingsCardPressed,
            ]}
        >
          <View style={styles.rankingsHeader}>
            <AppIcon name="podium-outline" size={HEADER_ICON_SIZE} color={board.number} />
            <Text style={[typeStyles.bodySm, font('600'), styles.rankingsHeaderTitle, { color: board.muted }]} numberOfLines={1}>
              {t('leagues.rankingsAndro')}
            </Text>
            <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{t('leagues.rankingsOpen')}</Text>
            <AppIcon name="chevron-forward" size={HEADER_ICON_SIZE} color={colors.accentInk} />
          </View>

          {content && hasPlaces ? (
              <>
                {content.hero ? (
                    <View>
                      <Text style={[typeStyles.caption, font('600'), { color: board.muted }]} numberOfLines={1}>
                        {content.hero.label}
                      </Text>
                      <Text
                          style={[typeStyles.numDisplay, { color: board.number }]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={HERO_MIN_SCALE}
                      >
                        {content.hero.value}
                      </Text>
                    </View>
                ) : null}

                {content.figures.length > 0 ? (
                    <View style={[styles.rankingsFigures, { borderTopColor: board.line }]}>
                      {content.figures.map((figure, index) => (
                          <Figure key={figure.label} figure={figure} divided={index > 0} line={board.line} muted={board.muted} />
                      ))}
                    </View>
                ) : null}
              </>
          ) : (
              <View style={styles.rankingsEmpty}>
                <Text style={[typeStyles.h4, { color: colors.ink }]}>{t('leagues.rankingsNoPlayer')}</Text>
                {hasMe === false ? (
                    <Text style={[typeStyles.bodySm, { color: board.muted }]}>{t('leagues.rankingsNoPlayerHint')}</Text>
                ) : null}
              </View>
          )}
        </Pressable>
      </View>
  );
}
