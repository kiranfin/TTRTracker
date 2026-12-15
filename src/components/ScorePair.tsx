import { StyleSheet, Text, View } from 'react-native';

import { space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { displayFont, typeStyles } from '../theme/typography';

type ScorePairProps = {
  home: string;
  guest: string;
  // Side that won; null while it is open or a draw
  winner: 'home' | 'guest' | null;
  // A running match shows both numbers in the live color
  live?: boolean;
};

/**
 * A result as two numbers ("9 : 6"): the winner's number strong, the loser's quiet. Screen readers hear "9:6".
 * Used for meetings in schedules and for the single matches of a match report.
 */
export function ScorePair({ home, guest, winner, live = false }: ScorePairProps) {
  const { colors } = useTheme();

  const sideStyle = (side: 'home' | 'guest') => {
    const won = winner === side;
    const color = live ? colors.live : winner && !won ? colors.inkSubtle : colors.ink;

    return [typeStyles.numLg, { color, ...displayFont(won ? '700' : '600') }];
  };

  return (
    <View style={styles.pair} accessible accessibilityLabel={`${home}:${guest}`}>
      <Text style={sideStyle('home')}>{home}</Text>
      <Text style={[typeStyles.numMd, { color: live ? colors.live : colors.inkSubtle }]}>:</Text>
      <Text style={sideStyle('guest')}>{guest}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.half,
  },
});
