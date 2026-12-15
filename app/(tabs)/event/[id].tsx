import { Image, ScrollView, Text, View } from 'react-native';
import { AppIcon } from '@/src/components/AppIcon';
import { Banner } from '@/src/components/Banner';
import { Button } from '@/src/components/Button';
import { EmptyState } from '@/src/components/EmptyState';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { Screen } from '@/src/components/Screen';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SkeletonList } from '@/src/components/SkeletonRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { displayText, numeralText, typeStyles } from '@/src/theme/typography';
import { useEventDetail } from '../../../src/features/events/hooks/useEventDetail';
import { styles } from '../../../src/features/events/styles';

const TITLE_SIZE = 30;
const TITLE_LINE_HEIGHT = 34;
const DATE_ICON_SIZE = 18;
const PRICE_SIZE = 16;

export default function EventDetailScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { event, loading, error, reload, dayLabel, timeLabel, openReservation, openU18Form } = useEventDetail();
  const when = [dayLabel, timeLabel].filter(Boolean).join(' · ');
  // A single action is the primary one, with two the reservation leads.
  const hasBoth = Boolean(event?.reservationUrl && event.u18Url);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader />

        {loading ? <SkeletonList count={3} avatar={false} /> : null}

        {!loading && error ? (
          <Banner tone="error" title={error} action={{ label: t('common.retry'), onPress: reload }} />
        ) : null}

        {!loading && !error && !event ? <EmptyState icon="calendar-outline" title={t('events.empty')} /> : null}

        {!loading && !error && event ? (
          <>
            <View style={styles.hero}>
              {event.imageUrl ? (
                <Image
                  source={{ uri: event.imageUrl }}
                  style={[styles.heroImage, { backgroundColor: colors.surfaceSunken }]}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                />
              ) : null}

              <Text accessibilityRole="header" style={[displayText(TITLE_SIZE, '700'), { lineHeight: TITLE_LINE_HEIGHT, color: colors.ink }]}>
                {event.title}
              </Text>

              {when ? (
                <View style={styles.dateRow}>
                  <AppIcon name="calendar-outline" size={DATE_ICON_SIZE} color={colors.inkMuted} />
                  <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{when}</Text>
                </View>
              ) : null}
            </View>

            {event.reservationUrl || event.u18Url ? (
              <View style={styles.actions}>
                {event.reservationUrl ? (
                  <Button variant="primary" icon="wine-outline" onPress={openReservation}>
                    {t('events.reserve')}
                  </Button>
                ) : null}
                {event.u18Url ? (
                  <Button variant={hasBoth ? 'secondary' : 'primary'} icon="document-text-outline" onPress={openU18Form}>
                    {t('events.u18')}
                  </Button>
                ) : null}
              </View>
            ) : null}

            {event.prices.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('events.pricesTitle')} />
                <ListGroup>
                  {event.prices.map((price, index) => (
                    <ListRow
                      key={`${price.label}-${index}`}
                      title={price.label}
                      trailing={
                        <Text style={[numeralText(PRICE_SIZE, '600'), styles.priceValue, { color: colors.ink }]} numberOfLines={2}>
                          {price.value}
                        </Text>
                      }
                    />
                  ))}
                </ListGroup>
              </View>
            ) : null}

            {event.description ? (
              <View style={styles.section}>
                <SectionHeader title={t('events.descriptionTitle')} />
                <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{event.description}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
