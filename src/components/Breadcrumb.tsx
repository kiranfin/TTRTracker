import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';

export type BreadcrumbItem = {
  label: string;
  onPress?: () => void;
};

const SEPARATOR_SIZE = 12;
const HIT_SLOP = { top: 13, bottom: 13, left: 4, right: 4 };

/** Path like "Ligen > TTBW > Kreis". Items with onPress are tappable, the last one is the current place. */
export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      {items.map((item, index) => {
        const last = index === items.length - 1;

        return (
          <View key={`${item.label}-${index}`} style={styles.item}>
            {index > 0 ? <Ionicons name="chevron-forward" size={SEPARATOR_SIZE} color={colors.inkSubtle} /> : null}

            <Pressable
              accessibilityRole={item.onPress ? 'link' : 'text'}
              disabled={!item.onPress}
              onPress={item.onPress}
              hitSlop={HIT_SLOP}
              style={styles.pressable}
            >
              <Text
                style={[
                  typeStyles.bodySm,
                  font(last ? '600' : '500'),
                  { color: last ? colors.ink : item.onPress ? colors.accentInk : colors.inkMuted },
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space[1],
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    flexShrink: 1,
  },
  pressable: {
    flexShrink: 1,
  },
});
