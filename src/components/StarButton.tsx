import { useI18n } from '../i18n/I18nProvider';
import { useTheme } from '../theme/ThemeProvider';
import { hapticLight } from '../utils/haptics';
import { IconButton } from './IconButton';

type StarButtonProps = {
  active: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

/** Star to save something as a favorite, 44 px target. In list rows its press handler stays separate from the row. */
export function StarButton({ active, onPress, accessibilityLabel }: StarButtonProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <IconButton
      icon={active ? 'star' : 'star-outline'}
      active={active}
      color={active ? colors.warning : colors.inkSubtle}
      accessibilityLabel={accessibilityLabel ?? t('tabs.favorites')}
      onPress={() => {
        hapticLight();
        onPress();
      }}
    />
  );
}
