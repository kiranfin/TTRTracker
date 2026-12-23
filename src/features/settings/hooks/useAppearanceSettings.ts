import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';

import { DEFAULT_ACCENT, normalizeAccent } from '@/src/theme/accents';
import { useTheme } from '@/src/theme/ThemeProvider';
import { messageOf } from '@/src/utils/errorText';
import type { Translate } from './types';

/** Theme mode, accent draft and background image of the settings screen. */
export function useAppearanceSettings(t: Translate) {
  const {
    colors,
    mode,
    accent,
    setMode,
    setAccent,
    backgroundImageUri,
    setBackgroundImageUri,
    clearBackgroundImageUri,
  } = useTheme();

  const [backgroundMessage, setBackgroundMessage] = useState<string | null>(null);
  const [backgroundLoading, setBackgroundLoading] = useState<'pick' | 'clear' | null>(null);

  const [draftAccent, setDraftAccent] = useState(() => normalizeAccent(accent));

  const savedAccent = useMemo(() => normalizeAccent(accent), [accent]);

  useEffect(() => {
    setDraftAccent(savedAccent);
  }, [savedAccent]);

  function handlePreviewAccent(hex: string) {
    setDraftAccent(normalizeAccent(hex));
  }

  function handleApplyAccent() {
    const normalized = normalizeAccent(draftAccent);

    setDraftAccent(normalized);
    setAccent(normalized).catch(() => undefined);
  }

  function handleResetAccentPreview() {
    handlePreviewAccent(DEFAULT_ACCENT);
  }

  async function handlePickBackgroundImage() {
    setBackgroundLoading('pick');
    setBackgroundMessage(null);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        throw new Error(t('settings.backgroundPermissionError'));
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.88,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        setBackgroundMessage(t('settings.backgroundNoChange'));
        return;
      }

      await setBackgroundImageUri(result.assets[0].uri);
      setBackgroundMessage(t('settings.backgroundSaved'));
    } catch (error) {
      setBackgroundMessage(messageOf(error, t, 'settings.backgroundSaveError'));
    } finally {
      setBackgroundLoading(null);
    }
  }

  async function handleClearBackgroundImage() {
    setBackgroundLoading('clear');
    setBackgroundMessage(null);

    try {
      await clearBackgroundImageUri();
      setBackgroundMessage(t('settings.backgroundRestored'));
    } catch (error) {
      setBackgroundMessage(messageOf(error, t, 'settings.backgroundRemoveError'));
    } finally {
      setBackgroundLoading(null);
    }
  }

  return {
    colors,
    mode,
    setMode,
    backgroundImageUri,
    backgroundMessage,
    backgroundLoading,
    draftAccent,
    handlePreviewAccent,
    handleApplyAccent,
    handleResetAccentPreview,
    handlePickBackgroundImage,
    handleClearBackgroundImage,
  };
}
