import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { radius, size, space } from '../theme/spacing';
import { useTheme } from '../theme/ThemeProvider';
import { typeStyles } from '../theme/typography';

type SearchInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
};

const ICON_SIZE = 20;
const FOCUS_BORDER = 2;
const REST_BORDER = 1;

/** Search field: sunken at rest, surface with a 2 px accent border while it has focus. */
export function SearchInput({ value, onChangeText, placeholder, onSubmitEditing, autoFocus }: SearchInputProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: focused ? colors.surface : colors.surfaceSunken,
          borderColor: focused ? colors.accent : 'transparent',
          borderWidth: focused ? FOCUS_BORDER : REST_BORDER,
        },
      ]}
    >
      <Ionicons name="search-outline" size={ICON_SIZE} color={colors.inkSubtle} />

      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        returnKeyType="search"
        placeholder={placeholder}
        placeholderTextColor={colors.inkSubtle}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, typeStyles.body, { color: colors.ink }]}
      />

      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.reset')}
          onPress={() => onChangeText('')}
          style={styles.clearButton}
        >
          <Ionicons name="close" size={ICON_SIZE} color={colors.inkSubtle} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: size.touch,
    borderRadius: radius.sm,
    paddingHorizontal: space[3] - 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  input: {
    flex: 1,
    paddingVertical: 0,
  },
  clearButton: {
    width: size.touch,
    height: size.touch,
    marginRight: -space[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
