import { useI18n } from '@/src/i18n/I18nProvider';
import type { RoundFilter } from '../types';
import { formatPercent, roundFilterLabel } from '../utils';
import { StatBand, StatBandCell, StatBandFigure } from './StatBand';

type BalanceStatStripProps = {
    roundFilter: RoundFilter;
    pointsWon: number;
    pointsLost: number;
    quote?: number;
};

// The period label ("Rückrunde") needs a bit more room than the two numbers
const PERIOD_FLEX = 1.2;
const VALUE_FLEX = 1;

/** Overview of the balances tab: period, points and quote between hairlines on the normal card surface, no bars. */
export function BalanceStatStrip({ roundFilter, pointsWon, pointsLost, quote }: BalanceStatStripProps) {
    const { t } = useI18n();

    const period = roundFilterLabel(roundFilter, t);
    const points = `${pointsWon}:${pointsLost}`;
    const quoteText = formatPercent(quote);

    return (
        <StatBand tone="plain">
            <StatBandCell flex={PERIOD_FLEX} divider={false} label={`${t('team.period')}: ${period}`}>
                <StatBandFigure label={t('team.period')} value={period} />
            </StatBandCell>

            <StatBandCell flex={VALUE_FLEX} divider label={`${t('team.points')}: ${points}`}>
                <StatBandFigure label={t('team.points')} value={points} />
            </StatBandCell>

            <StatBandCell flex={VALUE_FLEX} divider label={`${t('team.quote')}: ${quoteText}`}>
                <StatBandFigure label={t('team.quote')} value={quoteText} />
            </StatBandCell>
        </StatBand>
    );
}
