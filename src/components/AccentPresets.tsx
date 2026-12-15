import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { ACCENT_PRESETS, normalizeAccent } from '@/src/theme/accents';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { radius, size, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';

type AccentPresetsProps = {
  // The accent being previewed in the sheet (a "#rrggbb")
  value: string;
  // The custom color section is open, so "Eigene" counts as chosen when no preset matches
  customOpen?: boolean;
  onSelectPreset: (lightColor: string) => void;
  // Without it there is no "Eigene" tile (onboarding: the color wheel lives in the settings)
  onSelectCustom?: () => void;
};

const CHECK_SIZE = 20;
const SWATCH_RING = 2;
const COLUMNS = 4;

/**
 * The seven tuned accents and, if wanted, an "Eigene" tile for any other color. A preset is saved as its light color; the
 * swatch shows the color of the current theme, since that is what the accent will look like.
 */
export function AccentPresets({ value, customOpen = false, onSelectPreset, onSelectCustom }: AccentPresetsProps) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();

  const current = normalizeAccent(value);
  const presetSelected = ACCENT_PRESETS.some((preset) => preset.light === current);
  const customSelected = Boolean(onSelectCustom) && (customOpen || !presetSelected);

  return (
    <View style={styles.grid}>
      {ACCENT_PRESETS.map((preset) => {
        const selected = !customSelected && preset.light === current;
        const swatch = isDark ? preset.dark : preset.light;

        return (
          <Pressable
            key={preset.id}
            accessibilityRole="button"
            accessibilityLabel={t(preset.labelKey)}
            accessibilityState={{ selected }}
            onPress={() => onSelectPreset(preset.light)}
            style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.swatch, { backgroundColor: swatch, borderColor: selected ? colors.ink : swatch }]}>
              {selected ? <Ionicons name="checkmark" size={CHECK_SIZE} color={getReadableTextColor(swatch)} /> : null}
            </View>
            <Text style={[typeStyles.caption, styles.label, { color: colors.ink, ...font(selected ? '700' : '500') }]} numberOfLines={1}>
              {t(preset.labelKey)}
            </Text>
          </Pressable>
        );
      })}

      {onSelectCustom ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.accentCustom')}
          accessibilityState={{ selected: customSelected }}
          onPress={onSelectCustom}
          style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View
            style={[
              styles.swatch,
              { backgroundColor: colors.surfaceSunken, borderColor: customSelected ? colors.ink : colors.lineStrong },
            ]}
          >
            <Ionicons name={customSelected ? 'checkmark' : 'color-palette-outline'} size={CHECK_SIZE} color={colors.inkMuted} />
          </View>
          <Text style={[typeStyles.caption, styles.label, { color: colors.ink, ...font(customSelected ? '700' : '500') }]} numberOfLines={1}>
            {t('settings.accentOwn')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space[4],
  },
  item: {
    width: `${100 / COLUMNS}%`,
    alignItems: 'center',
    gap: space[1] + space.half,
  },
  swatch: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.full,
    borderWidth: SWATCH_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
