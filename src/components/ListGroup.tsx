import { Children, isValidElement, type ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { radius, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { Entrance } from './Entrance';

type ListGroupProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// A row with a leading avatar or icon starts its divider at the text, others at the row padding.
const DIVIDER_INSET_WITH_LEADING = 72;

function hasLeading(row: ReactNode) {
  return isValidElement<{ leading?: ReactNode }>(row) && Boolean(row.props.leading);
}

/** Card with hairline dividers between the rows. Empty children (false/null) are skipped. Fades in when it mounts. */
export function ListGroup({ children, style }: ListGroupProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);

  return (
    <Entrance style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.line }, style]}>
      {rows.map((row, index) => (
        <View key={index}>
          {index > 0 ? (
            <View
              style={[
                styles.divider,
                { backgroundColor: colors.line, marginLeft: hasLeading(row) ? DIVIDER_INSET_WITH_LEADING : space[4] },
              ]}
            />
          ) : null}
          {row}
        </View>
      ))}
    </Entrance>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
