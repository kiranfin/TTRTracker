import { Text, View } from 'react-native';
import { Card } from '@/src/components/Card';
import { useI18n } from '@/src/i18n/I18nProvider';
import { radius } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { MatchPreview } from '../hooks/useMatchPreview';
import { styles } from '../styles';

/** Preview before the match: average Q-TTR of both teams and the win chance derived from it (home accent, guest rival). */
export function TeamStrengthCard({ preview, homeTeam, awayTeam }: { preview: MatchPreview; homeTeam: string; awayTeam: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const homePercent = Math.round(preview.homeWinChance * 100);

  return (
    <Card style={styles.strengthCard}>
      <View style={styles.strengthHead}>
        <Text style={[typeStyles.bodyStrong, { color: colors.ink }]}>{t('match.previewTitle')}</Text>
        <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>
          {t('match.previewPlayers', { count: Math.min(preview.home.playerCount, preview.guest.playerCount) })}
        </Text>
      </View>

      <View style={styles.strengthBar}>
        <View style={{ flex: preview.homeWinChance, borderRadius: radius.xs, backgroundColor: colors.accent }} />
        <View style={{ flex: 1 - preview.homeWinChance, borderRadius: radius.xs, backgroundColor: colors.rival }} />
      </View>

      <View style={styles.strengthLegend}>
        <View style={styles.strengthSide}>
          <Text style={[typeStyles.numMd, { color: colors.accentInk }]}>{homePercent} %</Text>
          <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
            {homeTeam} · Ø {Math.round(preview.home.average)}
          </Text>
        </View>

        <View style={[styles.strengthSide, styles.strengthSideEnd]}>
          <Text style={[typeStyles.numMd, { color: colors.rival }]}>{100 - homePercent} %</Text>
          <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
            {awayTeam} · Ø {Math.round(preview.guest.average)}
          </Text>
        </View>
      </View>

      <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('match.previewHint')}</Text>
    </Card>
  );
}
