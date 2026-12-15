import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { LeagueAssociation } from '@/src/types/tttracker';
import { AssociationsSection } from './AssociationsSection';
import { RankBadge } from './RankBadge';
import { RankingsCard } from './RankingsCard';

const associations: LeagueAssociation[] = [
  { id: 'a1', association: 'TTBW', shortName: 'TTBW', name: 'Tischtennis Baden-Württemberg' },
  { id: 'a2', association: 'ByTTV', shortName: 'ByTTV', name: 'Bayern' },
];

describe('AssociationsSection', () => {
  it('groups the own association above the others and opens a tapped one', async () => {
    const onOpen = jest.fn();

    await renderWithProviders(
      <AssociationsSection associations={associations} ownOrganization="TTBW" loading={false} error={null} onRetry={jest.fn()} onOpen={onOpen} />,
    );

    expect(await screen.findByText('Dein Verband')).toBeTruthy();
    expect(screen.getByText('Weitere Verbände')).toBeTruthy();

    await fireEvent.press(screen.getByText('Bayern'));

    expect(onOpen).toHaveBeenCalledWith(associations[1]);
  });

  it('shows an error banner with a retry action', async () => {
    const onRetry = jest.fn();

    await renderWithProviders(
      <AssociationsSection associations={[]} ownOrganization={null} loading={false} error="Keine Verbindung" onRetry={onRetry} onOpen={jest.fn()} />,
    );

    expect(await screen.findByText('Keine Verbindung')).toBeTruthy();

    await fireEvent.press(screen.getByText('Erneut versuchen'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('RankBadge', () => {
  const league = { id: 'l', title: 'Bezirksliga', association: 'TTBW', groupId: '1', season: '26/27', source: 'club' as const };

  it('shows the rank of the own team', async () => {
    await renderWithProviders(<RankBadge league={league} standing={{ rank: '2' }} />);

    expect(await screen.findByText('2.')).toBeTruthy();
  });

  it('shows a dash when the place is unknown', async () => {
    await renderWithProviders(<RankBadge league={league} />);

    expect(await screen.findByText('–')).toBeTruthy();
  });
});

describe('RankingsCard', () => {
  it('shows the place in Germany big and every other place in full', async () => {
    await renderWithProviders(
      <RankingsCard ranks={{ germany: 123456, germanyGender: 98765, gender: 'm', world: 1234567, club: 4, clubSize: 38 }} hasMe />,
    );

    expect(await screen.findByText('Dein Platz in Deutschland')).toBeTruthy();
    expect(screen.getByText('123.456')).toBeTruthy();
    expect(screen.getByText('98.765')).toBeTruthy();
    expect(screen.getByText('1.234.567')).toBeTruthy();
    expect(screen.getByText(' von 38')).toBeTruthy();
  });

  it('explains where to pick the own player when none is set', async () => {
    await renderWithProviders(<RankingsCard ranks={null} hasMe={false} />);

    expect(await screen.findByText('Alle Spieler nach Q-TTR')).toBeTruthy();
    expect(screen.getByText(/Das bin ich/)).toBeTruthy();
  });

  it('leaves out the hint when the own places could not be loaded', async () => {
    await renderWithProviders(<RankingsCard ranks={null} hasMe />);

    expect(await screen.findByText('Alle Spieler nach Q-TTR')).toBeTruthy();
    expect(screen.queryByText(/Das bin ich/)).toBeNull();
  });
});
