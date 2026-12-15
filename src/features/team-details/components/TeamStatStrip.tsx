import { useI18n } from '@/src/i18n/I18nProvider';
import type { DetailTab } from '../types';
import { buildTeamStatBars } from '../teamStats';
import { formatPercent } from '../utils';
import { StatBand, StatBandBar, StatBandCell, StatBandDots, StatBandFigure, StatBandFigurePair } from './StatBand';

type TeamStatStripProps = {
    players: number;
    played: number;
    open: number;
    pointsWon: number;
    pointsLost: number;
    quote?: number;
    // Opens the tab behind a figure
    onSelect: (tab: DetailTab) => void;
};

// Width shares of the cells: players, games plus open (one shared season bar), record
const PLAYERS_FLEX = 0.85;
const SEASON_FLEX = 2;
const RECORD_FLEX = 1.2;

/** Players, games, open and record of a team in one accent tinted strip, each with a mini bar. A tap opens its tab. */
export function TeamStatStrip({ players, played, open, pointsWon, pointsLost, quote, onSelect }: TeamStatStripProps) {
    const { t } = useI18n();

    const bars = buildTeamStatBars({ players, played, open, pointsWon, pointsLost });
    const record = `${pointsWon}:${pointsLost}`;
    const quoteText = quote === undefined ? '' : formatPercent(quote);
    const recordLabel = quoteText ? `${t('team.record')} ${quoteText}` : t('team.record');

    return (
        <StatBand>
            <StatBandCell flex={PLAYERS_FLEX} divider={false} label={`${t('team.players')}: ${players}`} onPress={() => onSelect('lineup')}>
                <StatBandFigure label={t('team.players')} value={String(players)} />
                <StatBandDots count={bars.playerDots} />
            </StatBandCell>

            <StatBandCell
                flex={SEASON_FLEX}
                divider
                label={`${t('team.games')}: ${played}, ${t('team.open')}: ${open}`}
                onPress={() => onSelect('schedule')}
            >
                <StatBandFigurePair>
                    <StatBandFigure label={t('team.games')} value={String(played)} />
                    <StatBandFigure label={t('team.open')} value={String(open)} />
                </StatBandFigurePair>
                <StatBandBar fraction={bars.seasonFraction} />
            </StatBandCell>

            <StatBandCell flex={RECORD_FLEX} divider label={`${recordLabel}: ${record}`} onPress={() => onSelect('balances')}>
                <StatBandFigure label={recordLabel} value={record} accent />
                <StatBandBar fraction={bars.recordFraction} />
            </StatBandCell>
        </StatBand>
    );
}
