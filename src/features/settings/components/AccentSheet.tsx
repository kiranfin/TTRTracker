import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ColorPicker, { HueCircular, Panel1, Preview } from 'reanimated-color-picker';
import { AccentPresets } from '@/src/components/AccentPresets';
import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { CUSTOM_ACCENT_SWATCHES, findAccentPreset, normalizeAccent } from '@/src/theme/accents';
import { getReadableTextColor } from '@/src/theme/colorUtils';
import { radius, space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';


type SheetProps = {
  settings: SettingsController;
  visible: boolean;
  onClose: () => void;
};

const SWATCH_SIZE = 32;
const PICKER_SIZE = 132;
const PREVIEW_HEIGHT = 36;
const SELECTED_SCALE = 1.06;
const CHECK_SIZE = 17;

/**
 * Accent sheet: the seven presets first, "Eigene" opens the color wheel and the quick swatches for any other color.
 * Nothing changes in the app until "Akzent übernehmen" is pressed.
 */
export function AccentSheet({ settings, visible, onClose }: SheetProps) {
  const { colors } = useTheme();
  const { t, draftAccent, handlePreviewAccent, handleApplyAccent, handleResetAccentPreview } = settings;
  const [customOpen, setCustomOpen] = useState(false);

  // Open the custom section right away when the saved accent is not a preset
  useEffect(() => {
    if (visible) setCustomOpen(!findAccentPreset(draftAccent));
    // Only when the sheet opens, not while a color is being previewed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <BottomSheet visible={visible} title={t('settings.accentColor')} onClose={onClose}>
      {/* Modals need their own gesture root on Android, otherwise the picker does not react. */}
      <GestureHandlerRootView>
        <View style={styles.body}>
          <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{t('settings.accentSheetHint')}</Text>

          <AccentPresets
            value={draftAccent}
            customOpen={customOpen}
            onSelectPreset={(light) => {
              setCustomOpen(false);
              handlePreviewAccent(light);
            }}
            onSelectCustom={() => setCustomOpen(true)}
          />

          {customOpen ? (
            <View style={styles.custom}>
              <Text style={[typeStyles.overline, { color: colors.inkMuted }]}>{t('settings.accentCustom')}</Text>

              <ColorPicker
                value={draftAccent}
                thumbAnimationDuration={0}
                onCompleteJS={({ hex }) => {
                  handlePreviewAccent(hex);
                }}
              >
                <Preview style={styles.preview} hideInitialColor hideText />

                <View style={styles.wheelRow}>
                  <HueCircular thumbSize={28} sliderThickness={22} style={styles.hue} />
                  <Panel1 style={styles.panel} />
                </View>
              </ColorPicker>

              <View style={styles.swatches}>
                {CUSTOM_ACCENT_SWATCHES.map((swatch) => {
                  const normalizedSwatch = normalizeAccent(swatch);
                  const selected = normalizeAccent(draftAccent) === normalizedSwatch;

                  return (
                    <Pressable
                      key={normalizedSwatch}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('settings.accentColor')} ${normalizedSwatch}`}
                      accessibilityState={{ selected }}
                      onPress={() => handlePreviewAccent(normalizedSwatch)}
                      hitSlop={space[2]}
                      style={({ pressed }) => [
                        styles.swatch,
                        {
                          backgroundColor: normalizedSwatch,
                          borderColor: selected ? colors.ink : colors.line,
                          opacity: pressed ? 0.72 : 1,
                          transform: [{ scale: selected ? SELECTED_SCALE : 1 }],
                        },
                      ]}
                    >
                      {selected ? <Ionicons name="checkmark" size={CHECK_SIZE} color={getReadableTextColor(normalizedSwatch)} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              variant="ghost"
              icon="refresh-outline"
              onPress={() => {
                setCustomOpen(false);
                handleResetAccentPreview();
              }}
              style={styles.action}
            >
              {t('settings.resetAccent')}
            </Button>

            <Button
              variant="primary"
              icon="checkmark-outline"
              onPress={() => {
                handleApplyAccent();
                onClose();
              }}
              style={styles.action}
            >
              {t('settings.applyAccent')}
            </Button>
          </View>
        </View>
      </GestureHandlerRootView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: space[4],
    paddingBottom: space[3],
  },
  custom: {
    gap: space[3],
  },
  preview: {
    width: '100%',
    height: PREVIEW_HEIGHT,
    borderRadius: radius.md,
    marginBottom: space[3],
  },
  wheelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[4],
  },
  hue: {
    width: PICKER_SIZE,
    height: PICKER_SIZE,
  },
  panel: {
    width: PICKER_SIZE,
    height: PICKER_SIZE,
    borderRadius: radius.md,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space[3],
  },
  swatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: space[3],
  },
  action: {
    flex: 1,
  },
});
