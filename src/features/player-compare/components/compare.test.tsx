import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { PlayerComparisonData } from '../types';
import { MetricsTable } from './MetricsTable';
import { PlayersCard } from './PlayerSideCard';
import { WinChanceCard } from './WinChanceCard';

const comparison: PlayerComparisonData = {
  left: { nuid: '1', identity: { personName: 'Max Müller', clubName: 'TTV Pleidelsheim' }, ratings: { currentTtr: 1587, qttr: 1562, maxTtr: 1601 } },
  right: { nuid: '2', identity: { personName: 'Lukas Hofmann', clubName: 'SV Kornwestheim' }, ratings: { currentTtr: 1640, qttr: 1631, maxTtr: 1688 } },
};

describe('PlayersCard', () => {
  it('shows both players with their TTR', async () => {
    await renderWithProviders(
      <PlayersCard left={comparison.left} right={comparison.right} onChangeLeft={jest.fn()} onChangeRight={jest.fn()} />,
    );

    expect(await screen.findByText('Max Müller')).toBeTruthy();
    expect(screen.getByText('Lukas Hofmann')).toBeTruthy();
    expect(screen.getByText('1587')).toBeTruthy();
    expect(screen.getByText('1640')).toBeTruthy();
  });

  it('asks to pick a player for an empty side and changes a side on request', async () => {
    const onChangeRight = jest.fn();

    await renderWithProviders(
      <PlayersCard left={comparison.left} onChangeLeft={jest.fn()} onChangeRight={onChangeRight} />,
    );

    await fireEvent.press(await screen.findByText('Spieler wählen'));

    expect(onChangeRight).toHaveBeenCalledTimes(1);
  });
});

describe('WinChanceCard', () => {
  it('shows both chances and the difference', async () => {
    await renderWithProviders(<WinChanceCard comparison={comparison} />);

    expect(await screen.findByText('Differenz 53')).toBeTruthy();
    expect(screen.getAllByText(/ %$/)).toHaveLength(2);
  });

  it('says so when no chance can be computed', async () => {
    await renderWithProviders(
      <WinChanceCard comparison={{ ...comparison, left: { nuid: '1' } }} />,
    );

    expect(await screen.findByText('Siegchance laut TTR')).toBeTruthy();
    expect(screen.queryAllByText(/ %$/)).toHaveLength(0);
  });
});

describe('MetricsTable', () => {
  it('shows the first names as column headers and the values', async () => {
    await renderWithProviders(<MetricsTable comparison={comparison} leftStats={null} rightStats={null} />);

    expect(await screen.findByText('Max')).toBeTruthy();
    expect(screen.getByText('Lukas')).toBeTruthy();
    expect(screen.getByText('1562')).toBeTruthy();
    expect(screen.getByText('1688')).toBeTruthy();
  });
});
