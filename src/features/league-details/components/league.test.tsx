import { router } from 'expo-router';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { TableRow } from '@/src/types/tttracker';
import type { LeagueInfo } from '../types';
import { LeagueStandings } from './LeagueStandings';

const league: LeagueInfo = {
  title: 'Bezirksliga',
  association: 'TTBW',
  groupId: '9',
  season: '26/27',
  leagueSlug: 'bezirksliga',
  favoriteId: 'f',
};

const rows: TableRow[] = [
  { id: 'a', position: '1', teamName: 'SV Kornwestheim III', matches: '9', points: '16:2', ratio: '90:52', clubId: '1' },
  { id: 'b', position: '2', teamName: 'TTV Pleidelsheim II', matches: '9', points: '13:5', ratio: '80:59', clubId: '2' },
  { id: 'c', position: '8', teamName: 'TSV Bietigheim', matches: '9', points: '2:16', ratio: '40:71', clubId: '3', promotionState: 'relegation' } as TableRow,
];

describe('LeagueStandings', () => {
  it('shows rank, team, played games, diff and points', async () => {
    await renderWithProviders(<LeagueStandings rows={rows} league={league} scheduleStatsByTeam={new Map()} meClub={null} />);

    expect(await screen.findByText('SV Kornwestheim III')).toBeTruthy();
    expect(screen.getByText('16:2')).toBeTruthy();
    expect(screen.getByText('+38')).toBeTruthy();
    expect(screen.getByText('−31')).toBeTruthy();
    expect(screen.getByText('Abstieg')).toBeTruthy();
  });

  it('shows the empty state without rows', async () => {
    await renderWithProviders(<LeagueStandings rows={[]} league={league} scheduleStatsByTeam={new Map()} meClub={null} />);

    expect(await screen.findByText('Keine Tabelle gefunden')).toBeTruthy();
  });

  it('opens the team of a tapped row with the league context', async () => {
    const push = jest.spyOn(router, 'push').mockImplementation(() => undefined);

    await renderWithProviders(<LeagueStandings rows={rows} league={league} scheduleStatsByTeam={new Map()} meClub={null} />);

    await fireEvent.press(await screen.findByText('TTV Pleidelsheim II'));

    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/team/[teamId]',
        params: expect.objectContaining({ teamName: 'TTV Pleidelsheim II', leagueTitle: 'Bezirksliga', groupId: '9' }),
      }),
    );
    push.mockRestore();
  });
});
