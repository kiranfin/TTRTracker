import { Ionicons } from '@expo/vector-icons';
import { Text } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { languageOptions } from '@/src/i18n';
import { space } from '@/src/theme/spacing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { SettingsController } from '../hooks/useSettings';
import { REMINDER_LEAD_OPTIONS } from '../utils';

type OptionSheetProps = {
  settings: SettingsController;
  visible: boolean;
  onClose: () => void;
};

const CHECK_SIZE = 20;

/** Pick one language, the sheet closes with the choice. */
export function LanguageSheet({ settings, visible, onClose }: OptionSheetProps) {
  const { colors } = useTheme();
  const { t, language, setLanguage } = settings;

  return (
    <BottomSheet visible={visible} title={t('settings.languageTitle')} onClose={onClose}>
      <ListGroup>
        {languageOptions.map((option) => (
          <ListRow
            key={option.value}
            title={t(option.labelKey)}
            chevron={false}
            selected={language === option.value}
            trailing={language === option.value ? <Ionicons name="checkmark" size={CHECK_SIZE} color={colors.accentInk} /> : undefined}
            onPress={() => {
              setLanguage(option.value).catch(() => undefined);
              onClose();
            }}
          />
        ))}
      </ListGroup>
    </BottomSheet>
  );
}

/** Pick the times of the match reminder. Several can be on, so the sheet stays open. */
export function ReminderLeadSheet({ settings, visible, onClose }: OptionSheetProps) {
  const { colors } = useTheme();
  const { t, notificationSettings, handleToggleReminderLead } = settings;

  return (
    <BottomSheet visible={visible} title={t('settings.notifLeadRow')} onClose={onClose}>
      <ListGroup>
        {REMINDER_LEAD_OPTIONS.map((option) => {
          const selected = notificationSettings.reminderLeads.includes(option.value);

          return (
            <ListRow
              key={option.value}
              title={t(option.labelKey)}
              chevron={false}
              selected={selected}
              trailing={selected ? <Ionicons name="checkmark" size={CHECK_SIZE} color={colors.accentInk} /> : undefined}
              onPress={() => {
                handleToggleReminderLead(option.value).catch(() => undefined);
              }}
            />
          );
        })}
      </ListGroup>

      <Text style={[typeStyles.bodySm, { color: colors.inkMuted, paddingTop: space[3] }]}>{t('settings.notifLeadHint')}</Text>
    </BottomSheet>
  );
}
