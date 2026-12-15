import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { DEFAULT_RANKING_FILTER } from '../utils';
import { ActiveFilterChips } from './ActiveFilterChips';
import { PlacementCard } from './PlacementCard';
import { RankingRow } from './RankingTable';

describe('RankingRow', () => {
  it('shows rank, name, club and Q-TTR and reports a tap', async () => {
    const onPress = jest.fn();

    await renderWithProviders(
      <RankingRow rank={1234} entry={{ person_id: '1', full_name: 'Thomas Berger', club_name: 'TTC Weinheim', qttr: 2112 }} onPress={onPress} />,
    );

    expect(await screen.findByText('1.234')).toBeTruthy();
    expect(screen.getByText('TTC Weinheim')).toBeTruthy();
    expect(screen.getByText('2112')).toBeTruthy();

    await fireEvent.press(screen.getByText('Thomas Berger'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('ActiveFilterChips', () => {
  it('shows the filter chip with the count and opens the sheet', async () => {
    const onPress = jest.fn();

    await renderWithProviders(
      <ActiveFilterChips filter={DEFAULT_RANKING_FILTER} associations={[]} count={2} onPress={onPress} onChange={jest.fn()} />,
    );

    await fireEvent.press(await screen.findByText('Filter · 2'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('removes a single filter with its x', async () => {
    const onChange = jest.fn();
    const filter = { ...DEFAULT_RANKING_FILTER, ageClass: 'o40' as const };

    await renderWithProviders(
      <ActiveFilterChips filter={filter} associations={[]} count={1} onPress={jest.fn()} onChange={onChange} />,
    );

    await fireEvent.press(await screen.findByLabelText(/entfernen/i));

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ ageClass: 'all' }));
  });
});

describe('PlacementCard', () => {
  const baseProps = {
    hasMe: true,
    loading: false,
    error: null,
    freshness: null,
    gender: 'male' as const,
    onRetry: jest.fn(),
    onPressEntry: jest.fn(),
    onOpenSettings: jest.fn(),
    onShowAllGenders: jest.fn(),
  };

  it('asks to set the own profile when none is saved', async () => {
    const onOpenSettings = jest.fn();

    await renderWithProviders(<PlacementCard {...baseProps} data={null} hasMe={false} onOpenSettings={onOpenSettings} />);

    await fireEvent.press(await screen.findByText('Profil festlegen'));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('shows the error with a retry', async () => {
    const onRetry = jest.fn();

    await renderWithProviders(<PlacementCard {...baseProps} data={null} error="Nicht ladbar" onRetry={onRetry} />);

    expect(await screen.findByText('Nicht ladbar')).toBeTruthy();

    await fireEvent.press(screen.getByText('Erneut versuchen'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
