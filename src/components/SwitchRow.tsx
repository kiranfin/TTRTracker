import type { ReactNode } from 'react';

import { hapticSelection } from '../utils/haptics';
import { ListRow } from './ListRow';
import { SwitchControl } from './SwitchControl';

type SwitchRowProps = {
  title: string;
  leading?: ReactNode;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

const DISABLED_OPACITY = 0.4;

/** A setting that is switched on or off immediately, inside a list group. The whole row is the switch. */
export function SwitchRow({ title, leading, subtitle, value, onValueChange, disabled }: SwitchRowProps) {
  function toggle(next: boolean) {
    hapticSelection();
    onValueChange(next);
  }

  return (
    <ListRow
      leading={leading}
      title={title}
      subtitle={subtitle}
      chevron={false}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      onPress={disabled ? undefined : () => toggle(!value)}
      style={disabled ? { opacity: DISABLED_OPACITY } : undefined}
      trailing={<SwitchControl value={value} />}
    />
  );
}
