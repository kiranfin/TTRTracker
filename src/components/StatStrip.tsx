import type { ReactNode } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';

export type StatItem = {
  label: string;
  value: string;
  // Own color for the value, e.g. colors.positive
  color?: string;
  helper?: string;
};

/** Label on top, value below, optional small helper line. */
function StatCell({ item, valueStyle }: { item: StatItem; valueStyle: TextStyle }) {
  const { colors } = useTheme();

  return (
    <View style={styles.cell}>
      <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
        {item.label}
      </Text>
      <Text style={[valueStyle, { color: item.color ?? colors.ink }]} numberOfLines={1}>
        {item.value}
      </Text>
      {item.helper ? (
        <Text style={[typeStyles.caption, { color: colors.inkMuted }]} numberOfLines={1}>
          {item.helper}
        </Text>
      ) : null}
    </View>
  );
}

/** Two to four values side by side in one card, separated by hairlines. */
export function StatStrip({ items }: { items: StatItem[] }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.strip, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {items.map((item, index) => (
        <View
          key={`${item.label}-${index}`}
          style={[styles.stripItem, index > 0 && { borderLeftWidth: 1, borderLeftColor: colors.line }]}
        >
          <StatCell item={item} valueStyle={typeStyles.numLg} />
        </View>
      ))}
    </View>
  );
}

/** 2x2 grid of compact figures, label on top. */
export function StatGrid({ items, footer }: { items: StatItem[]; footer?: ReactNode }) {
  const { colors } = useTheme();

  return (
    <View>
      <View style={styles.grid}>
        {items.map((item, index) => (
          <View
            key={`${item.label}-${index}`}
            style={[styles.gridItem, { backgroundColor: colors.surface, borderColor: colors.line }]}
          >
            <StatCell item={item} valueStyle={typeStyles.numMd} />
          </View>
        ))}
      </View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
  },
  stripItem: {
    flex: 1,
    paddingVertical: space[3],
    paddingHorizontal: space[3] + 2,
  },
  cell: {
    gap: space.half,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  gridItem: {
    flexBasis: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: space[3] + 2,
  },
});
