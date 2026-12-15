import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { MeHeroCard } from './MeHeroCard';

const baseProps = {
  currentTtr: 1587,
  qTtr: 1562,
  maxTtr: 1601,
  winRate: 58,
  delta30: 24,
  series: [1500, 1520, 1587],
  goal: null,
  loading: false,
  error: null,
  onOpenProfile: jest.fn(),
  onRetry: jest.fn(),
};

describe('MeHeroCard', () => {
  it('shows the TTR, the change and the three key figures', async () => {
    await renderWithProviders(<MeHeroCard {...baseProps} />);

    expect(await screen.findByText('1587')).toBeTruthy();
    expect(screen.getByText('1562')).toBeTruthy();
    expect(screen.getByText('1601')).toBeTruthy();
    expect(screen.getByText('58 %')).toBeTruthy();
  });

  it('shows the way to the TTR goal when one is set', async () => {
    await renderWithProviders(<MeHeroCard {...baseProps} goal={{ goal: 1650, reached: false, remaining: 63, fraction: 0.6 }} />);

    expect(await screen.findByText('Ziel 1650')).toBeTruthy();
    expect(screen.getByText('noch 63')).toBeTruthy();
  });

  it('says reached once the goal is met', async () => {
    await renderWithProviders(<MeHeroCard {...baseProps} goal={{ goal: 1550, reached: true, remaining: 0, fraction: 1 }} />);

    expect(await screen.findByText('Erreicht')).toBeTruthy();
  });

  it('shows no goal bar without a goal', async () => {
    await renderWithProviders(<MeHeroCard {...baseProps} />);

    expect(await screen.findByText('1587')).toBeTruthy();
    expect(screen.queryByText(/Ziel/)).toBeNull();
  });

  it('opens the profile when the card is pressed', async () => {
    const onOpenProfile = jest.fn();

    await renderWithProviders(<MeHeroCard {...baseProps} onOpenProfile={onOpenProfile} />);

    await fireEvent.press(await screen.findByRole('button'));

    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it('shows the error with a retry instead of the numbers', async () => {
    const onRetry = jest.fn();

    await renderWithProviders(<MeHeroCard {...baseProps} error="Konnte nicht laden" onRetry={onRetry} />);

    expect(await screen.findByText('Konnte nicht laden')).toBeTruthy();
    expect(screen.queryByText('1587')).toBeNull();
  });
});
