import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { PlayerTtrCard } from './PlayerTtrCard';

const figures = { qTtr: 1579, maxTtr: 1612, maxDateLabel: 'Mär 2026', wins: 23, losses: 17, winRate: 57.5 };

const baseProps = {
  ttr: 1587,
  ttrDate: '2026-12-12',
  ttrSource: 'official' as const,
  monthlyDelta: 12,
  figures,
  isMeProfile: true,
};

describe('PlayerTtrCard', () => {
  it('shows the date line, the TTR and the change of 30 days', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} />);

    expect(await screen.findByText('TTR · Stand 12.12.2026')).toBeTruthy();
    expect(screen.getByText('1587')).toBeTruthy();
    expect(screen.getByText('12 in 30 Tagen')).toBeTruthy();
  });

  it('shows Q-TTR and best value with their distance to the TTR', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} />);

    expect(await screen.findByText('1579')).toBeTruthy();
    expect(screen.getByText('8 unter dem TTR')).toBeTruthy();
    expect(screen.getByText('1612')).toBeTruthy();
    expect(screen.getByText('noch 25, Mär 2026')).toBeTruthy();
  });

  it('says reached when the TTR is the best value', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} ttr={1612} />);

    expect(await screen.findByText('erreicht, Mär 2026')).toBeTruthy();
  });

  it('shows the record as text and as a labelled bar', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} isMeProfile={false} />);

    expect(await screen.findByText('23 Siege · 17 Niederlagen')).toBeTruthy();
    expect(screen.getByLabelText('Bilanz 23 Siege, 17 Niederlagen')).toBeTruthy();
    expect(screen.getByText('58 % Siege')).toBeTruthy();
  });

  it('shows no badge for an official value', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} />);

    expect(await screen.findByText('1587')).toBeTruthy();
    expect(screen.queryByText('Offiziell')).toBeNull();
  });

  it('marks a public value', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} ttrSource="public" />);

    expect(await screen.findByText('Öffentlicher Wert')).toBeTruthy();
  });

  it('leaves the figures out without history', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} figures={null} />);

    expect(await screen.findByText('1587')).toBeTruthy();
    expect(screen.queryByText('Q-TTR')).toBeNull();
    expect(screen.queryByText('Bilanz')).toBeNull();
  });

  it('hides the number while loading', async () => {
    await renderWithProviders(<PlayerTtrCard {...baseProps} loading />);

    expect(await screen.findByText('TTR · Stand 12.12.2026')).toBeTruthy();
    expect(screen.queryByText('1587')).toBeNull();
  });
});
