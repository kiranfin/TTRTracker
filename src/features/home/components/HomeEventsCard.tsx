import { Text, View } from 'react-native';
import { Banner } from '@/src/components/Banner';
import { Card } from '@/src/components/Card';
import { ListGroup } from '@/src/components/ListGroup';
import { SectionHeader } from '@/src/components/SectionHeader';
import { Skeleton } from '@/src/components/SkeletonRow';
import { EventRow } from '@/src/features/events/components';
import { formatEventDate } from '@/src/features/events/utils';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { EventSummary } from '@/src/types/events';
import { styles } from '../styles';

type HomeEventsCardProps = {
  events: EventSummary[];
  loading: boolean;
  error: string | null;
  onOpenAll: () => void;
  onOpenEvent: (event: EventSummary) => void;
};

const SKELETON_HEIGHT = 44;

/** Event section of the home screen: the events of the next three days, built like the club section. */
export function HomeEventsCard({
                                 events,
                                 loading,
                                 error,
                                 onOpenAll,
                                 onOpenEvent,
                               }: HomeEventsCardProps) {
  const { colors } = useTheme();
  const { t, language } = useI18n();

  return (
      <View style={styles.section}>
        <SectionHeader title={t('home.upcomingEvents')} actionLabel={t('common.viewAll')} onActionPress={onOpenAll} />

        {loading ? (
            <Card style={styles.inlineMessage}>
              <Skeleton height={SKELETON_HEIGHT} />
              <Skeleton height={SKELETON_HEIGHT} />
            </Card>
        ) : error ? (
            <Banner tone="error" title={error} />
        ) : events.length === 0 ? (
            <Card style={styles.inlineMessage}>
              <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('home.eventsEmpty')}</Text>
            </Card>
        ) : (
            <ListGroup>
              {events.map((event) => (
                  <EventRow
                      key={event.id}
                      event={event}
                      subtitle={formatEventDate(event, language)}
                      onPress={() => onOpenEvent(event)}
                  />
              ))}
            </ListGroup>
        )}
      </View>
  );
}
