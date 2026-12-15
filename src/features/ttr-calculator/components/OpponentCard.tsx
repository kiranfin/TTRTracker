import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Card } from '@/src/components/Card';
import { Chip } from '@/src/components/Chip';
import { IconButton } from '@/src/components/IconButton';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { TextField } from '@/src/components/TextField';
import { useI18n } from '@/src/i18n/I18nProvider';
import { radius, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { formatChange } from '@/src/utils/ttr';
import type { CalculatorOpponent } from '../useTtrCalculator';

type OpponentCardProps = {
  row: CalculatorOpponent;
  onChangeTtr: (text: string) => void;
  onChangeWon: (won: boolean) => void;
  onPick: () => void;
  onFactor: () => void;
  onRemove: () => void;
};

type TileProps = {
  label: string;
  value: string;
  color: string;
  background?: string;
};

const AVATAR_SIZE = 40;

function Tile({ label, value, color, background }: TileProps) {
  return (
      <View style={[styles.tile, background ? { backgroundColor: background } : null]}>
        <Text style={[typeStyles.caption, { color }]}>{label}</Text>
        <Text style={[typeStyles.numMd, { color }]}>{value}</Text>
      </View>
  );
}

/** One opponent: name and TTR, outcome switch, the chance and the points for a win and a loss. */
export function OpponentCard({ row, onChangeTtr, onChangeWon, onPick, onFactor, onRemove }: OpponentCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const title = row.name ?? t('calculator.opponentTitle', { n: row.index + 1 });
  const chance = row.winChance === null ? '–' : `${Math.round(row.winChance * 100)} %`;
  const points = (value: number | null) => (value === null ? '–' : formatChange(value));

  return (
      <Card style={styles.card}>
        <View style={styles.header}>
          <Avatar name={row.name} size={AVATAR_SIZE} tone="neutral" />

          <View style={styles.headerText}>
            <Text style={[typeStyles.bodyStrong, { color: colors.ink }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]} numberOfLines={1}>
              {row.ttr === null ? t('calculator.opponentTtr') : `TTR ${row.ttr}`}
            </Text>
          </View>

          <IconButton
              icon="search-outline"
              accessibilityLabel={row.name ? t('calculator.changeOpponent') : t('calculator.pickOpponent')}
              onPress={onPick}
          />
          <IconButton icon="close" accessibilityLabel={t('calculator.removeOpponent')} onPress={onRemove} />
        </View>

        <TextField
            label={t('calculator.opponentTtr')}
            value={row.ttrText}
            onChangeText={onChangeTtr}
            keyboardType="numeric"
            placeholder="1500"
        />

        {row.loading ? (
            <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('calculator.loadingOpponent')}</Text>
        ) : row.lookupFailed ? (
            <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{t('calculator.lookupFailed')}</Text>
        ) : null}

        <View style={styles.tiles}>
          <Tile label={t('calculator.winChance')} value={chance} color={colors.ink} />
          <Tile
              label={t('calculator.outcomeWin')}
              value={points(row.winPoints)}
              color={colors.positive}
              background={colors.positiveSoft}
          />
          <Tile
              label={t('calculator.outcomeLoss')}
              value={points(row.lossPoints)}
              color={colors.negative}
              background={colors.negativeSoft}
          />
        </View>

        <SegmentedTabs
            value={row.won ? 'win' : 'loss'}
            onChange={(value) => onChangeWon(value === 'win')}
            options={[
              { value: 'win', label: t('calculator.outcomeWin') },
              { value: 'loss', label: t('calculator.outcomeLoss') },
            ]}
        />

        <View style={styles.factor}>
          <Chip
              label={row.kOverride === null ? t('calculator.factorChipAuto', { k: row.k }) : t('calculator.factorChip', { k: row.k })}
              onPress={onFactor}
          />
        </View>
      </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space[4],
    gap: space[3],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  tiles: {
    flexDirection: 'row',
    gap: space[2],
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.sm,
    paddingVertical: space[1],
    paddingHorizontal: space[2],
  },
  factor: {
    flexDirection: 'row',
  },
});
