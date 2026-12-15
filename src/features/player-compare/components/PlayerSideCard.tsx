import { Pressable, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import type { PlayerCompareSide } from '../types';
import { formatOptionalNumber, getClubName, getPlayerName } from '../utils';
import { styles } from '../styles';

type PlayerHalfProps = {
  player?: PlayerCompareSide;
  // Side color: accent for the first player, rival for the opponent
  color: string;
  // The opponent gets a neutral avatar, the first player an accent one
  neutralAvatar?: boolean;
  onChange: () => void;
  onOpenProfile?: () => void;
};

const AVATAR_SIZE = 44;

// One card of the pair: side colored top edge, avatar, name, club, TTR and a "Change" link.
function PlayerHalf({ player, color, neutralAvatar, onChange, onOpenProfile }: PlayerHalfProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const name = player ? getPlayerName(player, t) : undefined;

  return (
      <View style={[styles.half, { backgroundColor: colors.surface, borderColor: colors.line, borderTopColor: color }]}>
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={name ?? t('compare.pickPlayer')}
            onPress={player && onOpenProfile ? onOpenProfile : onChange}
            style={styles.halfIdentity}
        >
          {name ? (
              <Avatar name={name} size={AVATAR_SIZE} tone={neutralAvatar ? 'neutral' : 'accent'} />
          ) : (
              <Avatar icon="person-add-outline" size={AVATAR_SIZE} />
          )}

          <Text style={[typeStyles.bodyStrong, { color: name ? colors.ink : colors.accentInk }]} numberOfLines={2}>
            {name ?? t('compare.pickPlayer')}
          </Text>

          {player ? (
              <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
                {getClubName(player, t)}
              </Text>
          ) : null}

          {player ? (
              <Text style={[typeStyles.numLg, { color: colors.ink }]}>{formatOptionalNumber(player.ratings?.currentTtr)}</Text>
          ) : null}
        </Pressable>

        <Pressable
            accessibilityRole="button"
            onPress={onChange}
            hitSlop={styles.changeHitSlop}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{t('compare.change')}</Text>
        </Pressable>
      </View>
  );
}

type PlayersCardProps = {
  left?: PlayerCompareSide;
  right?: PlayerCompareSide;
  onChangeLeft: () => void;
  onChangeRight: () => void;
  onOpenLeft?: () => void;
  onOpenRight?: () => void;
};

/** Both players side by side, the first with an accent edge, the opponent with a rival edge. */
export function PlayersCard({ left, right, onChangeLeft, onChangeRight, onOpenLeft, onOpenRight }: PlayersCardProps) {
  const { colors } = useTheme();

  return (
      <View style={styles.players}>
        <PlayerHalf player={left} color={colors.accent} onChange={onChangeLeft} onOpenProfile={onOpenLeft} />
        <PlayerHalf player={right} color={colors.rival} neutralAvatar onChange={onChangeRight} onOpenProfile={onOpenRight} />
      </View>
  );
}
