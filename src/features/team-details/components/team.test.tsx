import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { TeamContext } from '../types';
import { BalanceStatStrip } from './BalanceStatStrip';
import { LineupTab } from './LineupTab';
import { TeamHeader } from './TeamHeader';
import { TeamStatStrip } from './TeamStatStrip';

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

describe('TeamStatStrip', () => {
  it('shows the four figures with the quote and opens the matching tab', async () => {
    const onSelect = jest.fn();

    await renderWithProviders(
      <TeamStatStrip players={6} played={8} open={10} pointsWon={58} pointsLost={38} quote={58 / 96} onSelect={onSelect} />,
    );

    expect(await screen.findByText('58:38')).toBeTruthy();
    expect(screen.getByText('Bilanz 60%')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Spieler: 6'));
    await fireEvent.press(screen.getByLabelText('Spiele: 8, Offen: 10'));
    await fireEvent.press(screen.getByLabelText('Bilanz 60%: 58:38'));

    expect(onSelect.mock.calls).toEqual([['lineup'], ['schedule'], ['balances']]);
  });

  it('leaves out the quote when nothing was played', async () => {
    await renderWithProviders(<TeamStatStrip players={0} played={0} open={18} pointsWon={0} pointsLost={0} onSelect={jest.fn()} />);

    expect(await screen.findByText('Bilanz')).toBeTruthy();
    expect(screen.getByText('0:0')).toBeTruthy();
  });
});

describe('BalanceStatStrip', () => {
  it('shows period, points and quote', async () => {
    await renderWithProviders(<BalanceStatStrip roundFilter="vr" pointsWon={30} pointsLost={10} quote={0.75} />);

    expect(await screen.findByText('Hinrunde')).toBeTruthy();
    expect(screen.getByText('30:10')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByLabelText('Punkte: 30:10')).toBeTruthy();
    expect(screen.getByLabelText('Quote: 75%')).toBeTruthy();
  });
});
