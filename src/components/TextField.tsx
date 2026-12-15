import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { font, typeStyles } from '../theme/typography';

type TextFieldProps = Pick<
  TextInputProps,
  'value' | 'maxLength' | 'onChangeText' | 'placeholder' | 'keyboardType' | 'autoCapitalize' | 'autoCorrect' | 'secureTextEntry' | 'onSubmitEditing' | 'returnKeyType'
> & {
  // A label is required for accessibility; hide it visually only with an explicit accessibilityLabel.
  label?: string;
  accessibilityLabel?: string;
  helper?: string;
  error?: string;
  disabled?: boolean;
  // Multi-line note field, 96 px high
  multiline?: boolean;
};

const AREA_HEIGHT = 96;
const FOCUS_BORDER = 2;
const REST_BORDER = 1;
const DISABLED_OPACITY = 0.5;
const ERROR_ICON_SIZE = 16;

/** Text input with a label above and helper or error text below. */
export function TextField({
  label,
  accessibilityLabel,
  helper,
  error,
  disabled,
  multiline,
  placeholder,
  ...inputProps
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.negative : focused ? colors.accent : 'transparent';

  return (
    <View style={styles.field}>
      {label ? <Text style={[typeStyles.bodySm, styles.label, { color: colors.ink }]}>{label}</Text> : null}

      <View
        style={[
          styles.input,
          multiline && styles.area,
          {
            backgroundColor: focused || error ? colors.surface : colors.surfaceSunken,
            borderColor,
            borderWidth: focused || error ? FOCUS_BORDER : REST_BORDER,
            opacity: disabled ? DISABLED_OPACITY : 1,
          },
        ]}
      >
        <TextInput
          {...inputProps}
          accessibilityLabel={accessibilityLabel ?? label}
          editable={!disabled}
          multiline={multiline}
          placeholder={placeholder}
          placeholderTextColor={colors.inkSubtle}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[typeStyles.body, styles.text, multiline && styles.areaText, { color: colors.ink }]}
        />
      </View>

      {error ? (
        <View style={styles.errorRow} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={ERROR_ICON_SIZE} color={colors.negative} />
          <Text style={[typeStyles.bodySm, styles.errorText, { color: colors.negative }]}>{error}</Text>
        </View>
      ) : helper ? (
        <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: space[1] + 2,
  },
  label: {
    ...font('600'),
  },
  input: {
    minHeight: size.touch,
    borderRadius: radius.sm,
    paddingHorizontal: space[3] + 1,
    justifyContent: 'center',
  },
  area: {
    height: AREA_HEIGHT,
    justifyContent: 'flex-start',
    paddingTop: space[2] + 2,
  },
  text: {
    paddingVertical: 0,
  },
  areaText: {
    textAlignVertical: 'top',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  errorText: {
    flexShrink: 1,
  },
});
