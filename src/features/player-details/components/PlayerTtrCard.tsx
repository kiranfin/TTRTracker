import { Badge } from '@/src/components/Badge';
import { ScoreboardCard } from '@/src/components/ScoreboardCard';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { PlayerRatingSource } from '@/src/types/tttracker';
import { formatDate } from '@/src/utils/normalizers';
import { PlayerTtrFigures, type PlayerTtrFiguresData } from './PlayerTtrFigures';

type PlayerTtrCardProps = {
  ttr?: number;
  ttrDate?: string;
  ttrSource?: PlayerRatingSource;
  monthlyDelta?: number;
  // Q-TTR, best value and record; null while the history is missing
  figures: PlayerTtrFiguresData | null;
  // Shows the card's skeleton
  loading?: boolean;
  // The own profile is tinted in the accent, other players sit on a normal surface.
  isMeProfile: boolean;
};

/**
 * The TTR of the shown player: date line, the big number with the change of 30 days, then Q-TTR and best value with
 * their distance to the TTR and the record as a bar. A badge only marks a value that is not official.
 */
export function PlayerTtrCard({ ttr, ttrDate, ttrSource, monthlyDelta, figures, loading, isMeProfile }: PlayerTtrCardProps) {
  const { t } = useI18n();
  const tone = isMeProfile ? 'accent' : 'plain';

  return (
    <ScoreboardCard
      tone={tone}
      label={ttrDate ? t('player.ttrAsOf', { date: formatDate(ttrDate) }) : 'TTR'}
      labelRight={ttr !== undefined && ttrSource && ttrSource !== 'official' ? <Badge>{t(`player.ratingSource.${ttrSource}`)}</Badge> : undefined}
      value={ttr}
      delta={typeof monthlyDelta === 'number' ? monthlyDelta : undefined}
      deltaSuffix={t('home.in30Days')}
      loading={loading}
      footer={figures ? <PlayerTtrFigures {...figures} ttr={ttr} tone={tone} /> : undefined}
    />
  );
}
