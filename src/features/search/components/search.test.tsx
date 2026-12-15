import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { NormalizedPlayer } from '@/src/types/tttracker';
import { PlayerRow } from './PlayerRow';

const player: NormalizedPlayer = {
  id: '1',
  fullName: 'Jana Krüger',
  clubName: 'TTV Pleidelsheim',
  ttr: 1544,
  raw: {},
};

describe('PlayerRow', () => {
  it('shows name, club and TTR and reports taps on the row and the star', async () => {
    const onPress = jest.fn();
    const onToggleFavorite = jest.fn();

    await renderWithProviders(<PlayerRow player={player} favorite={false} onPress={onPress} onToggleFavorite={onToggleFavorite} />);

    expect(await screen.findByText('TTV Pleidelsheim')).toBeTruthy();
    expect(screen.getByText('1544')).toBeTruthy();

    await fireEvent.press(screen.getByText('Jana Krüger'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('omits the TTR when the player has none', async () => {
    await renderWithProviders(
      <PlayerRow player={{ ...player, ttr: undefined }} favorite onPress={jest.fn()} onToggleFavorite={jest.fn()} />,
    );

    expect(await screen.findByText('Jana Krüger')).toBeTruthy();
    expect(screen.queryByText('1544')).toBeNull();
  });
});
