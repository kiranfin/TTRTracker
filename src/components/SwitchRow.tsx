import { Switch } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { hapticSelection } from '../utils/haptics';
import { ListRow } from './ListRow';

type SwitchRowProps = {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

const DISABLED_OPACITY = 0.4;

/** A setting that is switched on or off immediately, inside a list group. Tapping the row toggles it too. */
export function SwitchRow({ title, subtitle, value, onValueChange, disabled }: SwitchRowProps) {
  const { colors } = useTheme();

  function toggle(next: boolean) {
    hapticSelection();
    onValueChange(next);
  }

  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      chevron={false}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      onPress={disabled ? undefined : () => toggle(!value)}
      style={disabled ? { opacity: DISABLED_OPACITY } : undefined}
      trailing={
        <Switch
          value={value}
          disabled={disabled}
          onValueChange={toggle}
          accessibilityLabel={title}
          trackColor={{ false: colors.lineStrong, true: colors.accent }}
          ios_backgroundColor={colors.lineStrong}
          thumbColor={colors.surface}
        />
      }
    />
  );
}
