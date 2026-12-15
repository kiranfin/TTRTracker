import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { ScoreboardCard } from './ScoreboardCard';

describe('ScoreboardCard', () => {
  it('shows the label, the number, the change and the stats', async () => {
    await renderWithProviders(
      <ScoreboardCard
        label="Dein TTR"
        value={1587}
        delta={24}
        deltaSuffix="in 30 Tagen"
        stats={[
          { label: 'Q-TTR', value: '1562' },
          { label: 'Bilanz', value: '58 %' },
        ]}
      />,
    );

    expect(await screen.findByText('Dein TTR')).toBeTruthy();
    expect(screen.getByText('1587')).toBeTruthy();
    expect(screen.getByText('24 in 30 Tagen')).toBeTruthy();
    expect(screen.getByText('Q-TTR')).toBeTruthy();
    expect(screen.getByText('58 %')).toBeTruthy();
  });

  it('shows a dash when the number is missing', async () => {
    await renderWithProviders(<ScoreboardCard label="Dein TTR" value={null} />);

    expect(await screen.findByText('–')).toBeTruthy();
  });

  it('shows placeholders instead of the key figures while loading', async () => {
    await renderWithProviders(
      <ScoreboardCard label="Dein TTR" value={1587} stats={[{ label: 'Q-TTR', value: '1562' }]} loading />,
    );

    expect(await screen.findByText('Dein TTR')).toBeTruthy();
    expect(screen.queryByText('Q-TTR')).toBeNull();
    expect(screen.queryByText('1562')).toBeNull();
  });

  it('hides the number while loading', async () => {
    await renderWithProviders(<ScoreboardCard label="Dein TTR" value={1587} loading />);

    expect(await screen.findByText('Dein TTR')).toBeTruthy();
    expect(screen.queryByText('1587')).toBeNull();
  });

  it('shows the error with a retry button', async () => {
    const onRetry = jest.fn();

    await renderWithProviders(
      <ScoreboardCard label="Dein TTR" error="Der TTR konnte nicht geladen werden" onRetry={onRetry} retryLabel="Erneut versuchen" />,
    );

    expect(await screen.findByText('Der TTR konnte nicht geladen werden')).toBeTruthy();

    await fireEvent.press(screen.getByText('Erneut versuchen'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders custom content instead of the number block', async () => {
    await renderWithProviders(
      <ScoreboardCard label="Live" value={1587}>
        <Text>3:1</Text>
      </ScoreboardCard>,
    );

    expect(await screen.findByText('3:1')).toBeTruthy();
    expect(screen.queryByText('1587')).toBeNull();
  });
});
