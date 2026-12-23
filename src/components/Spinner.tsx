import { ActivityIndicator, type ColorValue } from 'react-native';

import { useTheme } from '@/src/theme/ThemeProvider';

type SpinnerProps = {
  size?: 'small' | 'large';
  /** Defaults to the accent color. Pass the text color of the surface the spinner sits on when it is not neutral. */
  color?: ColorValue;
  /** Read out by screen readers. Leave empty when the text next to the spinner already says what loads. */
  label?: string;
};

/** The one loading indicator of the app, in the accent color unless told otherwise. */
export function Spinner({ size = 'small', color, label }: SpinnerProps) {
  const { colors } = useTheme();

  return <ActivityIndicator size={size} color={color ?? colors.accent} accessibilityLabel={label} />;
}
