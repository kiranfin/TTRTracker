import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { LeagueTable, type LeagueTableRow } from './LeagueTable';

const rows: LeagueTableRow[] = [
  { id: 'a', rank: 1, team: 'TTV Pleidelsheim II', played: 10, games: '98:52', points: 18, zone: 'up' },
  { id: 'b', rank: 2, team: 'SV Kornwestheim III', played: 10, games: '90:60', points: 16 },
  { id: 'c', rank: 3, team: 'TSV Bietigheim', played: 10, games: '60:90', points: 6, zone: 'down' },
];

const labels = {
  team: 'Mannschaft',
  played: 'Sp.',
  games: 'Spiele',
  points: 'Pkt.',
  promotion: 'Aufstieg',
  relegation: 'Abstieg',
};

describe('LeagueTable', () => {
  it('renders header, rows and the legend of the zones that occur', async () => {
    await renderWithProviders(<LeagueTable rows={rows} labels={labels} />);

    expect(await screen.findByText('Mannschaft')).toBeTruthy();
    expect(screen.getByText('TTV Pleidelsheim II')).toBeTruthy();
    expect(screen.getByText('98:52')).toBeTruthy();
    expect(screen.getByText('Aufstieg')).toBeTruthy();
    expect(screen.getByText('Abstieg')).toBeTruthy();
  });

  it('leaves out a legend entry for a zone without teams', async () => {
    await renderWithProviders(<LeagueTable rows={rows.slice(0, 2)} labels={labels} />);

    expect(await screen.findByText('Aufstieg')).toBeTruthy();
    expect(screen.queryByText('Abstieg')).toBeNull();
  });

  it('reports the pressed row', async () => {
    const onPressRow = jest.fn();

    await renderWithProviders(<LeagueTable rows={rows} labels={labels} onPressRow={onPressRow} />);

    await fireEvent.press(await screen.findByText('TSV Bietigheim'));

    expect(onPressRow).toHaveBeenCalledWith(rows[2]);
  });

  it('shows the diff column and a legend entry for playoff zones', async () => {
    const withDiff: LeagueTableRow[] = [
      { id: 'a', rank: '1', team: 'Alpha', played: '9', diff: '+38', points: '16:2' },
      { id: 'b', rank: '7', team: 'Beta', played: '9', diff: '−19', points: '4:14', zone: 'playoff' },
    ];

    await renderWithProviders(<LeagueTable rows={withDiff} labels={{ ...labels, diff: 'Diff', playoff: 'Relegation' }} />);

    expect(await screen.findByText('Diff')).toBeTruthy();
    expect(screen.getByText('+38')).toBeTruthy();
    expect(screen.getByText('Relegation')).toBeTruthy();
  });
});
