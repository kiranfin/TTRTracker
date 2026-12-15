import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Button } from '@/src/components/Button';
import { IconButton } from '@/src/components/IconButton';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { font, typeStyles } from '@/src/theme/typography';
import { parseDateInput, buildCalendarMonthDays, formatDateInput, addMonths } from '../utils';
import { calendarStyles as styles } from '../calendarStyles';

type CalendarPickerModalProps = {
    visible: boolean;
    title: string;
    value: string;
    onSelect: (value: string) => void;
    onClose: () => void;
};

const WEEKDAY_LETTERS = 2;
const DAYS_PER_WEEK = 7;
// 1 January 2024 was a Monday, so the labels run Monday to Sunday.
const MONDAY_REFERENCE = { year: 2024, month: 0, day: 1 };

/** Month grid dialog to pick one date. Selecting a day, "Today" or "Clear" closes it. */
export function CalendarPickerModal({ visible, title, value, onSelect, onClose }: CalendarPickerModalProps) {
    const { colors } = useTheme();
    const { t, language } = useI18n();
    const locale = language === 'de' ? 'de-DE' : 'en-GB';
    const [visibleMonth, setVisibleMonth] = useState(() => parseDateInput(value) ?? new Date());

    useEffect(() => {
        if (!visible) return;

        setVisibleMonth(parseDateInput(value) ?? new Date());
    }, [visible, value]);

    const calendarDays = useMemo(() => buildCalendarMonthDays(visibleMonth), [visibleMonth]);

    const selectedDate = parseDateInput(value);
    const selectedKey = selectedDate ? formatDateInput(selectedDate) : '';
    const todayKey = formatDateInput(new Date());

    const weekdayLabels = Array.from({ length: DAYS_PER_WEEK }, (_, index) =>
        new Date(MONDAY_REFERENCE.year, MONDAY_REFERENCE.month, MONDAY_REFERENCE.day + index)
            .toLocaleDateString(locale, { weekday: 'short' })
            .replace('.', '')
            .slice(0, WEEKDAY_LETTERS),
    );

    const monthLabel = visibleMonth.toLocaleDateString(locale, { month: 'long', year: 'numeric' });

    function choose(next: string) {
        onSelect(next);
        onClose();
    }

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <Pressable style={[styles.overlay, { backgroundColor: colors.scrim }]} onPress={onClose}>
                <Pressable
                    style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.line }]}
                    onPress={() => undefined}
                >
                    <View style={styles.topRow}>
                        <Text style={[typeStyles.h4, { color: colors.ink }]}>{title}</Text>

                        <IconButton icon="close" accessibilityLabel={t('common.close')} onPress={onClose} />
                    </View>

                    <View style={styles.monthRow}>
                        <IconButton
                            tonal
                            icon="chevron-back"
                            accessibilityLabel={t('club.previousMonth')}
                            onPress={() => setVisibleMonth((current) => addMonths(current, -1))}
                        />

                        <Text style={[typeStyles.h6, styles.monthText, { color: colors.ink }]}>{monthLabel}</Text>

                        <IconButton
                            tonal
                            icon="chevron-forward"
                            accessibilityLabel={t('club.nextMonth')}
                            onPress={() => setVisibleMonth((current) => addMonths(current, 1))}
                        />
                    </View>

                    <View style={styles.weekdayRow}>
                        {weekdayLabels.map((weekday) => (
                            <Text key={weekday} style={[typeStyles.caption, styles.weekdayText, { color: colors.inkMuted }]}>
                                {weekday}
                            </Text>
                        ))}
                    </View>

                    <View style={styles.grid}>
                        {calendarDays.map((day, index) => {
                            if (!day) {
                                return <View key={`empty-${index}`} style={styles.daySlot} />;
                            }

                            const dayKey = formatDateInput(day);
                            const selected = dayKey === selectedKey;
                            const today = dayKey === todayKey;

                            return (
                                <Pressable
                                    key={dayKey}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected }}
                                    onPress={() => choose(dayKey)}
                                    style={({ pressed }) => [
                                        styles.daySlot,
                                        styles.dayButton,
                                        {
                                            backgroundColor: selected ? colors.accent : pressed ? colors.accentSoft : 'transparent',
                                            borderColor: selected ? colors.accent : today ? colors.accentInk : 'transparent',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            typeStyles.body,
                                            font(selected || today ? '600' : '400'),
                                            { color: selected ? colors.onAccent : colors.ink },
                                        ]}
                                    >
                                        {day.getDate()}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    <View style={styles.footer}>
                        <Button variant="outline" size="sm" style={styles.footerButton} onPress={() => choose('')}>
                            {t('club.clear')}
                        </Button>

                        <Button size="sm" style={styles.footerButton} onPress={() => choose(formatDateInput(new Date()))}>
                            {t('club.today')}
                        </Button>
                    </View>
                </Pressable>
            </Pressable>
        </Modal>
    );
}
