import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { styles } from '../styles';

type DateFilterButtonProps = {
    label: string;
    value: string;
    invalid: boolean;
    disabled: boolean;
    onPress: () => void;
};

const CALENDAR_ICON_SIZE = 18;
const DISABLED_OPACITY = 0.6;

/** Field-like button that shows a chosen date and opens the calendar. A wrong or empty date gets the error border. */
export function DateFilterButton({ label, value, invalid, disabled, onPress }: DateFilterButtonProps) {
    const { colors } = useTheme();
    const { t } = useI18n();

    return (
        <View style={styles.dateInputBlock}>
            <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{label}</Text>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${value || t('club.chooseDate')}`}
                onPress={onPress}
                disabled={disabled}
                style={({ pressed }) => [
                    styles.dateButton,
                    {
                        backgroundColor: pressed ? colors.surfaceSunken : colors.surface,
                        borderColor: invalid ? colors.negative : colors.lineStrong,
                        opacity: disabled ? DISABLED_OPACITY : 1,
                    },
                ]}
            >
                <Text style={[typeStyles.body, styles.dateButtonText, { color: value ? colors.ink : colors.inkSubtle }]} numberOfLines={1}>
                    {value || t('club.chooseDate')}
                </Text>

                <Ionicons name="calendar-outline" size={CALENDAR_ICON_SIZE} color={colors.inkMuted} />
            </Pressable>
        </View>
    );
}
