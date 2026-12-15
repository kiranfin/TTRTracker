import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet } from '@/src/components/BottomSheet';
import { Button } from '@/src/components/Button';
import { useI18n } from '@/src/i18n/I18nProvider';
import { BIRTH_YEAR_MIN, parseBirthYear } from '@/src/storage/mePlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { TextField } from '@/src/components/TextField';
import { styles } from '../styles';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  birthYear: number | null;
  /** Saves the birth year (null deletes it), false on an error. */
  onSave: (year: number | null) => Promise<boolean>;
};

// The birth year stays on the device and only feeds the automatic change factor of the TTR calculator (youth bonus).
export function BirthYearSheet({ visible, onClose, birthYear, onSave }: SheetProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<'save' | 'clear' | null>(null);

  // Start with the saved birth year when the sheet opens
  useEffect(() => {
    if (!visible) return;

    setInput(birthYear === null ? '' : String(birthYear));
    setInvalid(false);
    // Only on open, not on every change of the birth year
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
        <Text style={[typeStyles.bodySm, { color: colors.inkMuted }]}>{t('settings.birthYearDescription')}</Text>

        <TextField
          value={input}
          error={invalid ? t('settings.birthYearInvalid', { min: BIRTH_YEAR_MIN, max: new Date().getFullYear() }) : undefined}
          onChangeText={(value) => {
            setInput(value);
            setInvalid(false);
          }}
          keyboardType="number-pad"
          placeholder={t('settings.birthYearPlaceholder')}
          accessibilityLabel={t('settings.birthYearPlaceholder')}
          maxLength={4}
        />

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
