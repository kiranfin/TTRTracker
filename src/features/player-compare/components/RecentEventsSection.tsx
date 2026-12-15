import { useState } from 'react';
import { Text, View } from 'react-native';
import { DeltaText } from '@/src/components/Delta';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SegmentedTabs } from '@/src/components/SegmentedTabs';
import { useI18n } from '@/src/i18n/I18nProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import { splitLocalDateTime } from '@/src/utils/dates';
import { formatDate } from '@/src/utils/normalizers';
import type { PlayerComparisonData, SideId } from '../types';
import { formatOptionalNumber, getEvents, getPlayerName, numberFromUnknown, sortEventsNewestFirst } from '../utils';
import { styles } from '../styles';

const EVENT_DELTA_SIZE = 14;

/** The latest events of the chosen player with the TTR afterwards and the change. */
export function RecentEventsSection({ comparison }: { comparison: PlayerComparisonData }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [side, setSide] = useState<SideId>('left');

  const player = comparison[side];
  const events = sortEventsNewestFirst(getEvents(player)).slice(0, 5);

  return (
      <View style={styles.section}>
        <SectionHeader title={t('compare.latestEvents')} />

        <SegmentedTabs
            value={side}
            onChange={setSide}
            options={[
              { value: 'left', label: getPlayerName(comparison.left, t) },
              { value: 'right', label: getPlayerName(comparison.right, t) },
            ]}
        />

        {events.length > 0 ? (
            <ListGroup>
              {events.map((event) => (
                  <ListRow
                      key={`${side}-${event.event_id}`}
                      title={event.event_name ?? t('compare.unknownEvent')}
                      subtitle={event.event_date_time ? formatDate(splitLocalDateTime(event.event_date_time).date) : t('common.dateUnknown')}
                      trailing={
                        <View style={styles.eventTrailing}>
                          <Text style={[typeStyles.numRow, { color: colors.ink }]}>{formatOptionalNumber(numberFromUnknown(event.ttr_after))}</Text>
                          <DeltaText value={numberFromUnknown(event.ttr_delta)} size={EVENT_DELTA_SIZE} />
                        </View>
                      }
                  />
              ))}
            </ListGroup>
        ) : (
            <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{t('compare.noEvents')}</Text>
        )}
      </View>
  );
}
