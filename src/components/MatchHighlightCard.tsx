import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';
import { Badge } from './Badge';
import { Card } from './Card';

type MatchHighlightCardProps = {
  badge: string;
  dateLabel?: string;
  homeTeam: string;
  awayTeam: string;
  // Result instead of "vs", e.g. for the last match
  score?: string;
  footer?: string;
  onPress?: () => void;
  // Small action bottom right, e.g. "In Kalender"
  action?: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void };
};

const ACTION_ICON_SIZE = 16;

/** Highlighted match (next match or last result): badge with date, both teams facing each other. */
export function MatchHighlightCard({ badge, dateLabel, homeTeam, awayTeam, score, footer, onPress, action }: MatchHighlightCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.top}>
        <Badge tone="accent">{badge}</Badge>
        {dateLabel ? (
          <Text style={[typeStyles.bodySm, font('500'), styles.date, { color: colors.inkMuted }]} numberOfLines={1}>
            {dateLabel}
          </Text>
        ) : null}
      </View>

      <View style={styles.teams}>
        <Text style={[typeStyles.bodyStrong, styles.team, { color: colors.ink }]} numberOfLines={2}>
          {homeTeam}
        </Text>
        {score ? (
          <Text style={[typeStyles.numRow, { color: colors.ink }]}>{score}</Text>
        ) : (
          <Text style={[typeStyles.bodySm, font('600'), { color: colors.inkSubtle }]}>{t('home.versus')}</Text>
        )}
        <Text style={[typeStyles.bodyStrong, styles.team, styles.teamAway, { color: colors.ink }]} numberOfLines={2}>
          {awayTeam}
        </Text>
      </View>

      {footer || action ? (
        <View style={[styles.footer, { borderTopColor: colors.line }]}>
          <Text style={[typeStyles.bodySm, styles.footerText, { color: colors.inkSubtle }]} numberOfLines={1}>
            {footer ?? ''}
          </Text>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              hitSlop={space[2]}
              onPress={action.onPress}
              style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name={action.icon} size={ACTION_ICON_SIZE} color={colors.accentInk} />
              <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{action.label}</Text>
            </Pressable>
          ) : null}
          {onPress ? <Ionicons name="chevron-forward" size={ACTION_ICON_SIZE} color={colors.inkSubtle} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space[4],
    gap: space[3],
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  date: {
    flexShrink: 1,
  },
  teams: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3] - 2,
  },
  team: {
    flex: 1,
  },
  teamAway: {
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingTop: space[3] - 2,
    borderTopWidth: 1,
  },
  footerText: {
    flex: 1,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
});
