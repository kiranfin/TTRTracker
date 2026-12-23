import { getEventTtr } from '@/src/utils/ttrHistory';
import { Ionicons } from '@expo/vector-icons';

import { openMatch } from '@/src/features/match-details/navigation';

import { Pressable, Text, View } from 'react-native';

import { DateBlock } from '@/src/components/DateBlock';

import { DeltaText } from '@/src/components/Delta';

import { ListRow } from '@/src/components/ListRow';

import { useI18n } from '@/src/i18n/I18nProvider';

import { useTheme } from '@/src/theme/ThemeProvider';

import { font, typeStyles } from '@/src/theme/typography';

import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getEventMeetingId, getEventWinLoss } from '../utils';
import { styles } from '../styles';

import { HistoryMatchCard } from './HistoryMatchCard';

import { devOr } from '@/src/utils/errorText';


type HistoryEventRowProps = {
  event: NormalizedTtrHistoryEvent;
  expanded: boolean;
  onPress: () => void;
};

const CHEVRON_SIZE = 18;
const LINK_HIT_SLOP = { top: 10, bottom: 10 };

/** List row of a history entry: date, meeting, change and TTR afterwards; expanded it shows the single matches. */
export function HistoryEventRow({ event, expanded, onPress }: HistoryEventRowProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const meetingId = getEventMeetingId(event);
  const winLoss = getEventWinLoss(event);
  const record = winLoss.won + winLoss.lost > 0 ? `${winLoss.won}:${winLoss.lost}` : undefined;
  const subtitle = [event.leagueName, record].filter(Boolean).join(' · ');
  const ttr = getEventTtr(event);

  return (
      <View>
        <ListRow
            leading={<DateBlock date={event.date} />}
            title={event.meetingLabel ?? event.title}
            subtitle={subtitle || undefined}
            selected={expanded}
            chevron={false}
            accessibilityState={{ expanded }}
            onPress={onPress}
            trailing={
              <View style={styles.historyRowTrailing}>
                <View style={styles.historyRowScore}>
                  <DeltaText value={event.delta} />
                  {ttr !== undefined ? (
                      <Text style={[typeStyles.caption, { color: colors.inkMuted }]}>{ttr}</Text>
                  ) : null}
                </View>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={CHEVRON_SIZE} color={colors.inkSubtle} />
              </View>
            }
        />

        {expanded ? (
            <View style={styles.historyExpanded}>
              {event.matches.length > 0 ? (
                  event.matches.map((match) => <HistoryMatchCard key={match.id} match={match} />)
              ) : (
                  <Text style={[typeStyles.bodySm, styles.historyExpandedText, { color: colors.inkMuted }]}>
                    {devOr(t, 'player.noMatchDetails', 'errors.noDetails')}
                  </Text>
              )}

              {meetingId ? (
                  <Pressable
                      accessibilityRole="link"
                      onPress={() => openMatch({ id: meetingId })}
                      hitSlop={LINK_HIT_SLOP}
                      style={[styles.reportLink, styles.historyExpandedText]}
                  >
                    <Text style={[typeStyles.bodySm, font('600'), { color: colors.accentInk }]}>{t('player.openMatchReport')}</Text>
                  </Pressable>
              ) : null}
            </View>
        ) : null}
      </View>
  );
}
