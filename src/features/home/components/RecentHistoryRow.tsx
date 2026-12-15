import { openMatch } from '@/src/features/match-details/navigation';
import { DateBlock } from '@/src/components/DateBlock';
import { DeltaText } from '@/src/components/Delta';
import { ListRow } from '@/src/components/ListRow';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { NormalizedTtrHistoryEvent } from '@/src/types/tttracker';
import { getEventMeetingId, getEventWinLoss } from '../../player-details/utils';

/**
 * One entry of the recent matches: date on the left, opponent and record in the middle, TTR change on the right.
 * With a match report the row opens it, otherwise the own profile.
 */
export function RecentHistoryRow({
                                   event,
                                   onOpenProfile,
                                 }: {
  event: NormalizedTtrHistoryEvent;
  onOpenProfile: () => void;
}) {
  const { t } = useI18n();
  const meetingId = getEventMeetingId(event);
  const winLoss = getEventWinLoss(event);
  const hasRecord = winLoss.won + winLoss.lost > 0;

  const subtitle = [
    event.leagueName,
    hasRecord ? t('home.singlesRecord', { won: winLoss.won, lost: winLoss.lost }) : undefined,
  ]
      .filter(Boolean)
      .join(' · ');

  return (
      <ListRow
          leading={<DateBlock date={event.date} />}
          title={event.meetingLabel ?? event.title ?? t('home.historyEntry')}
          subtitle={subtitle || undefined}
          chevron={false}
          onPress={
            meetingId
                ? () => openMatch({ id: meetingId })
                : onOpenProfile
          }
          trailing={<DeltaText value={event.delta} />}
      />
  );
}
