import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { CalculatorOpponent } from '../useTtrCalculator';
import { OpponentCard } from './OpponentCard';
import { ResultCard } from './ResultCard';

const row: CalculatorOpponent = {
  id: 'opp-1',
  index: 0,
  name: 'Jonas Weber',
  ttrText: '1502',
  won: true,
  kOverride: null,
  facts: null,
  loading: false,
  lookupFailed: false,
  ttr: 1502,
  autoK: 16,
  reasons: [],
  k: 16,
  winChance: 0.62,
  winPoints: 6,
  lossPoints: -10,
};

const handlers = {
  onChangeTtr: jest.fn(),
  onChangeWon: jest.fn(),
  onPick: jest.fn(),
  onFactor: jest.fn(),
  onRemove: jest.fn(),
};

describe('OpponentCard', () => {
  it('shows the chance and the points for a win and a loss', async () => {
    await renderWithProviders(<OpponentCard row={row} {...handlers} />);

    expect(await screen.findByText('Jonas Weber')).toBeTruthy();
    expect(screen.getByText('62 %')).toBeTruthy();
    expect(screen.getByText('+6')).toBeTruthy();
    expect(screen.getByText('-10')).toBeTruthy();
  });

  it('shows dashes while the ratings are incomplete', async () => {
    await renderWithProviders(
      <OpponentCard row={{ ...row, ttr: null, ttrText: '', winChance: null, winPoints: null, lossPoints: null }} {...handlers} />,
    );

    expect(await screen.findAllByText('–')).toHaveLength(3);
  });

  it('removes the opponent and switches the outcome', async () => {
    const onRemove = jest.fn();
    const onChangeWon = jest.fn();

    await renderWithProviders(<OpponentCard row={row} {...handlers} onRemove={onRemove} onChangeWon={onChangeWon} />);

    await fireEvent.press(await screen.findByLabelText('Gegner entfernen'));
    expect(onRemove).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getAllByText('Niederlage').at(-1)!);
    expect(onChangeWon).toHaveBeenCalledWith(false);
  });
});

describe('ResultCard', () => {
  it('shows the own TTR before and after, and the opponent when there is one', async () => {
    await renderWithProviders(
      <ResultCard
        own={1587}
        result={{ games: 1, won: 0, ownDelta: -3, ownAfter: 1584, opponent: { before: 1640, delta: 3, after: 1643 } }}
      />,
    );

    expect(await screen.findByText(/1587 → 1584/)).toBeTruthy();
    expect(screen.getByText('1640 → 1643')).toBeTruthy();
    expect(screen.getByText('0 von 1 Einzeln gewonnen')).toBeTruthy();
  });

  it('leaves out the opponent line for several games', async () => {
    await renderWithProviders(
      <ResultCard own={1500} result={{ games: 2, won: 1, ownDelta: 4, ownAfter: 1504, opponent: null }} />,
    );

    expect(await screen.findByText(/1500 → 1504/)).toBeTruthy();
    expect(screen.queryByText('Gegner')).toBeNull();
  });
});
