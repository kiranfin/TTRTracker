import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { MatchTimelineCell } from '../progress';
import type { MatchRowWithScore, MatchSideLink } from '../types';
import { MatchHero } from './MatchHero';
import { MatchSection } from './MatchSection';

const homeLink: MatchSideLink = { kind: 'club', organization: 'TTBW', clubNumber: '1', title: 'Pleidelsheim II' };

function heroProps(overrides: Partial<Parameters<typeof MatchHero>[0]> = {}) {
  return {
    league: 'Bezirksliga Staffel 2',
    homeTeam: 'Pleidelsheim II',
    awayTeam: 'Markgröningen',
    score: '6:4',
    status: 'Live',
    live: true,
    homeWon: false,
    awayWon: false,
    homeLink,
    awayLink: null,
    onOpenTeam: jest.fn(),
    stats: [{ label: 'Sätze', value: '21:14' }],
    progress: { played: 10, running: 1, total: 16 },
    timeline: ['home', 'guest', 'running', 'open'] as MatchTimelineCell[],
    freshness: null,
    ...overrides,
  };
}

function row(overrides: Partial<MatchRowWithScore>): MatchRowWithScore {
  return {
    id: 'r1',
    name: 'Spiel 1',
    type: 'single',
    homePlayers: [{ name: 'Max Müller' }],
    awayPlayers: [{ name: 'Tom Seidel' }],
    result: '3:1',
    sets: ['11:7', '9:11', '11:6', '11:8'],
    winner: 'home',
    runningScore: '1:0',
    ...overrides,
  };
}

describe('MatchHero', () => {
  it('shows league, live badge, score, progress and totals', async () => {
    await renderWithProviders(<MatchHero {...heroProps()} />);

    expect(await screen.findByText('Bezirksliga Staffel 2')).toBeTruthy();
    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('6:4')).toBeTruthy();
    expect(screen.getByText('10 von 16 gespielt')).toBeTruthy();
    expect(screen.getByText('1 laufend')).toBeTruthy();
    expect(screen.getByText('21:14')).toBeTruthy();
  });

  it('describes the timeline in words', async () => {
    await renderWithProviders(<MatchHero {...heroProps()} />);

    expect(await screen.findByLabelText('Verlauf der Spiele: 1 für Pleidelsheim II, 1 für Markgröningen')).toBeTruthy();
  });

  it('shows no progress before the start', async () => {
    await renderWithProviders(<MatchHero {...heroProps({ score: 'vs', live: false, status: 'Geplant', progress: null, timeline: null })} />);

    expect(await screen.findByText('vs')).toBeTruthy();
    expect(screen.queryByText(/gespielt/)).toBeNull();
  });

  it('opens a team that has a link', async () => {
    const onOpenTeam = jest.fn();

    await renderWithProviders(<MatchHero {...heroProps({ onOpenTeam })} />);
    await fireEvent.press(await screen.findByLabelText('Pleidelsheim II'));

    expect(onOpenTeam).toHaveBeenCalledWith(homeLink);
  });
});

describe('MatchSection', () => {
  it('says "läuft" for a running match and "offen" for one that has not started', async () => {
    const rows = [
      row({ id: 'a' }),
      row({ id: 'b', winner: null, sets: ['11:8', '7:5'], result: '1:0', runningScore: '1:0' }),
      row({ id: 'c', winner: null, sets: [], result: '-', runningScore: '1:0' }),
    ];

    await renderWithProviders(<MatchSection title="Einzelspiele" rows={rows} live />);

    expect(await screen.findByText('Einzelspiele')).toBeTruthy();
    expect(screen.getByText('11:8 · 7:5 läuft')).toBeTruthy();
    expect(screen.getByText('offen')).toBeTruthy();
    expect(screen.getByLabelText('3:1')).toBeTruthy();
  });

  it('shows both numbers of a finished match on their own', async () => {
    await renderWithProviders(<MatchSection title="Einzelspiele" rows={[row({ result: '3:2', sets: ['11:7', '9:11', '11:6', '8:11', '11:9'] })]} live={false} />);

    expect(await screen.findByText('3')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getAllByLabelText('Sieger')).toHaveLength(1);
    expect(screen.getByText('Stand 1:0')).toBeTruthy();
  });

  it('numbers doubles with a D prefix', async () => {
    await renderWithProviders(<MatchSection title="Doppelspiele" rows={[row({ type: 'double' })]} live={false} />);

    expect(await screen.findByText('D1')).toBeTruthy();
  });
});
