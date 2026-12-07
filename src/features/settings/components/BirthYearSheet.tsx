import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { BIRTH_YEAR_MIN, parseBirthYear } from '@/src/storage/mePlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { styles } from '../styles';
import { SettingsInput } from './SettingsInput';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  birthYear: number | null;
  /** Speichert den Jahrgang (null löscht ihn), false bei einem Fehler. */
  onSave: (year: number | null) => Promise<boolean>;
};

// Der Jahrgang bleibt auf dem Gerät und dient nur dem automatischen Änderungsfaktor im TTR Rechner (Jugend Zuschlag).
export function BirthYearSheet({ visible, onClose, birthYear, onSave }: SheetProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<'save' | 'clear' | null>(null);

  // Beim Öffnen mit dem gespeicherten Jahrgang starten
  useEffect(() => {
    if (!visible) return;

    setInput(birthYear === null ? '' : String(birthYear));
    setInvalid(false);
    // Nur beim Öffnen, nicht bei jeder Änderung des Jahrgangs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function run(kind: 'save' | 'clear') {
    const year = kind === 'save' ? parseBirthYear(input) : null;

    if (kind === 'save' && year === null) {
      setInvalid(true);

      return;
    }

    setBusy(kind);

    try {
      if (await onSave(year)) onClose();
    } finally {
      setBusy(null);
    }
  }

  return (
    <BottomSheet visible={visible} title={t('settings.birthYear')} onClose={onClose}>
      <View style={styles.sheetBody}>
        <Text style={[typography.caption, { color: colors.mutedText }]}>{t('settings.birthYearDescription')}</Text>

        <SettingsInput
          value={input}
          onChangeText={(value) => {
            setInput(value);
            setInvalid(false);
          }}
          keyboardType="number-pad"
          placeholder={t('settings.birthYearPlaceholder')}
          maxLength={4}
        />

        {invalid ? (
          <Text style={[typography.caption, { color: colors.destructive }]}>
            {t('settings.birthYearInvalid', { min: BIRTH_YEAR_MIN, max: new Date().getFullYear() })}
          </Text>
        ) : null}

        <Button icon="save-outline" loading={busy === 'save'} disabled={busy !== null} onPress={() => void run('save')}>
          {t('common.save')}
        </Button>

        {birthYear !== null ? (
          <Button variant="outline" icon="trash-outline" loading={busy === 'clear'} disabled={busy !== null} onPress={() => void run('clear')}>
            {t('common.remove')}
          </Button>
        ) : null}
      </View>
    </BottomSheet>
  );
}
