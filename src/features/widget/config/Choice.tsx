import { Pressable, Text } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';

/** One selectable row of a widget settings list. */
export function Choice({ label, detail, selected, onPress }: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.line,
        backgroundColor: selected ? colors.accentSoft : colors.surface,
      }}
    >
      <Text style={{ color: colors.ink, ...typeStyles.label }}>{label}</Text>
      {detail ? <Text style={{ color: colors.inkMuted, ...typeStyles.caption, marginTop: 2 }}>{detail}</Text> : null}
    </Pressable>
  );
}
