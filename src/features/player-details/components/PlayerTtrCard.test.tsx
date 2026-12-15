import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { PlayerTtrCard } from './PlayerTtrCard';

const baseProps = {
  ttr: 1544,
  ttrDate: '2026-12-12',
  ttrSource: 'official' as const,
  monthlyDelta: 31,
  compareLabel: 'Mit mir vergleichen',
  onCompare: jest.fn(),
};

describe('PlayerTtrCard', () => {
  it('shows the TTR, the official badge and the change for another player', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} isMeProfile={false} />);

    expect(await screen.findByText('1544')).toBeTruthy();
    expect(screen.getByText('Offiziell')).toBeTruthy();
  });

  it('shows the TTR on the scoreboard for the own profile', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} isMeProfile />);

    expect(await screen.findByText('1544')).toBeTruthy();
    expect(screen.getByText('Offiziell')).toBeTruthy();
  });

  it('labels a public value as not official', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} ttrSource="public" isMeProfile={false} />);

    expect(await screen.findByText('Öffentlicher Wert')).toBeTruthy();
    expect(screen.queryByText('Offiziell')).toBeNull();
  });

  it('starts the comparison', async () => {
    const onCompare = jest.fn();

    await renderWithProviders(<PlayerTtrCard {...baseProps} onCompare={onCompare} isMeProfile={false} />);

    await fireEvent.press(await screen.findByText('Mit mir vergleichen'));

    expect(onCompare).toHaveBeenCalledTimes(1);
  });

  it('shows a dash without a TTR and no source badge', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} ttr={undefined} isMeProfile={false} />);

    expect(await screen.findByText('–')).toBeTruthy();
    expect(screen.queryByText('Offiziell')).toBeNull();
  });
});
