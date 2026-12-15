import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { FavoriteItem } from '@/src/types/tttracker';
import { FavoriteRow } from './FavoriteRow';

const playerFavorite: FavoriteItem = {
  id: 'p1',
  type: 'player',
  title: 'Jana Krüger',
  subtitle: 'TTV Pleidelsheim',
  createdAt: '2026-01-01',
  ttr: 1544,
  params: { clubName: 'TTV Pleidelsheim' },
};

describe('FavoriteRow', () => {
  it('shows name, club and TTR and opens the favorite', async () => {
    const onPress = jest.fn();

    await renderWithProviders(<FavoriteRow item={playerFavorite} editing={false} onPress={onPress} onRemove={jest.fn()} />);

    expect(await screen.findByText('TTV Pleidelsheim')).toBeTruthy();
    expect(screen.getByText('1544')).toBeTruthy();

    await fireEvent.press(screen.getByText('Jana Krüger'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows a remove button while editing and no longer opens the favorite', async () => {
    const onPress = jest.fn();
    const onRemove = jest.fn();

    await renderWithProviders(<FavoriteRow item={playerFavorite} editing onPress={onPress} onRemove={onRemove} />);

    await fireEvent.press(await screen.findByLabelText('Aus Favoriten entfernen: Jana Krüger'));

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});
