import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { TeamContext } from '../types';
import { LineupTab } from './LineupTab';
import { TeamHeader } from './TeamHeader';

const team: TeamContext = {
  teamId: '1',
  teamName: 'TTV Pleidelsheim II',
  teamNameSlug: 'ttv-pleidelsheim-ii',
  leagueTitle: 'Bezirksliga Staffel 2',
  association: 'TTBW',
  groupId: '9',
  season: '26/27',
  apiSeason: '2026',
  leagueSlug: 'bezirksliga',
};

describe('TeamHeader', () => {
  it('shows the team and opens league and club', async () => {
    const onOpenLeague = jest.fn();
    const onOpenClub = jest.fn();

    await renderWithProviders(<TeamHeader team={team} onOpenLeague={onOpenLeague} onOpenClub={onOpenClub} />);

    expect(await screen.findByText('TTV Pleidelsheim II')).toBeTruthy();

    await fireEvent.press(screen.getByText(/Bezirksliga Staffel 2/));
    await fireEvent.press(screen.getByText('Zum Verein'));

    expect(onOpenLeague).toHaveBeenCalledTimes(1);
    expect(onOpenClub).toHaveBeenCalledTimes(1);
  });

  it('shows plain text without a league link and no club link without a club', async () => {
    await renderWithProviders(<TeamHeader team={team} />);

    expect(await screen.findByText(/Bezirksliga Staffel 2/)).toBeTruthy();
    expect(screen.queryByText('Zum Verein')).toBeNull();
    expect(screen.queryByText(/Zur Tabelle/)).toBeNull();
  });
});

describe('LineupTab', () => {
  it('lists the players with position and TTR', async () => {
    await renderWithProviders(
      <LineupTab players={[{ id: '7', name: 'Max Müller', rank: '1.1', qttr: '1587' }, { name: 'Jana Krüger' }]} />,
    );

    expect(await screen.findByText('Max Müller')).toBeTruthy();
    expect(screen.getByText('1.1')).toBeTruthy();
    expect(screen.getByText('1587')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('shows the empty state without players', async () => {
    await renderWithProviders(<LineupTab players={[]} />);

    expect(await screen.findByText('Keine Aufstellung gefunden')).toBeTruthy();
  });
});
