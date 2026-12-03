import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { TTR_GOAL_MAX, TTR_GOAL_MIN } from '@/src/storage/ttrGoal';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';
import { styles } from '../styles';
import { SettingsInput } from './SettingsInput';

type SheetProps = {
  settings: SettingsController;
  visible: boolean;
  onClose: () => void;
};

// Das TTR Ziel für das gleichnamige Widget. Eine Zahl, leer lassen und "Entfernen" löscht es.
export function TtrGoalSheet({ settings, visible, onClose }: SheetProps) {
  const { colors } = useTheme();
  const { t, ttrGoal, handleSaveTtrGoal, handleClearTtrGoal } = settings;
  const [input, setInput] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<'save' | 'clear' | null>(null);

  // Beim Öffnen mit dem gespeicherten Ziel starten
  useEffect(() => {
    if (!visible) return;

    setInput(ttrGoal === null ? '' : String(ttrGoal));
    setInvalid(false);
    // Nur beim Öffnen, nicht bei jeder Änderung des Ziels
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function save() {
    setBusy('save');

    try {
      const saved = await handleSaveTtrGoal(input);

      setInvalid(!saved);

      if (saved) onClose();
    } finally {
      setBusy(null);
    }
  }

  async function clear() {
    setBusy('clear');

    try {
      if (await handleClearTtrGoal()) onClose();
    } finally {
      setBusy(null);
    }
  }

  return (
    <BottomSheet visible={visible} title={t('settings.ttrGoal')} onClose={onClose}>
      <View style={styles.sheetBody}>
        <Text style={[typography.caption, { color: colors.mutedText }]}>{t('settings.ttrGoalDescription')}</Text>

        <SettingsInput
          value={input}
          onChangeText={(value) => {
            setInput(value);
            setInvalid(false);
          }}
          keyboardType="number-pad"
          placeholder={t('settings.ttrGoalPlaceholder')}
          maxLength={4}
        />

        {invalid ? (
          <Text style={[typography.caption, { color: colors.destructive }]}>
            {t('settings.ttrGoalInvalid', { min: TTR_GOAL_MIN, max: TTR_GOAL_MAX })}
          </Text>
        ) : null}

        <Button icon="save-outline" loading={busy === 'save'} disabled={busy !== null} onPress={() => void save()}>
          {t('common.save')}
        </Button>

        {ttrGoal !== null ? (
          <Button variant="outline" icon="trash-outline" loading={busy === 'clear'} disabled={busy !== null} onPress={() => void clear()}>
            {t('common.remove')}
          </Button>
        ) : null}
      </View>
    </BottomSheet>
  );
}
