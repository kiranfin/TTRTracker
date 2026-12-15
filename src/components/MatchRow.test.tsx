import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../test/renderWithProviders';
import { getMatchResult, MatchRow } from './MatchRow';

describe('getMatchResult', () => {
  it('computes the result from the own side', () => {
    expect(getMatchResult(9, 5, 'home')).toBe('win');
    expect(getMatchResult(9, 5, 'away')).toBe('loss');
    expect(getMatchResult(8, 8, 'home')).toBe('draw');
  });

  it('is unknown without a score or an own team', () => {
    expect(getMatchResult(undefined, 5, 'home')).toBeUndefined();
    expect(getMatchResult(9, 5, undefined)).toBeUndefined();
  });
});

describe('MatchRow', () => {
  it('shows a result marker and both scores for the own completed match', async () => {
    await renderWithProviders(
      <MatchRow
        homeTeam="TTV Pleidelsheim II"
        awayTeam="SV Kornwestheim III"
        homeScore="9"
        awayScore="5"
        status="completed"
        highlightTeam="TTV Pleidelsheim II"
      />,
    );

    expect(await screen.findByText('S')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('shows the loss marker from the viewer side when the own team plays away', async () => {
    await renderWithProviders(
      <MatchRow
        homeTeam="TSV Bietigheim"
        awayTeam="TTV Pleidelsheim II"
        homeScore="9"
        awayScore="7"
        status="completed"
        highlightTeam="TTV Pleidelsheim II"
      />,
    );

    expect(await screen.findByText('N')).toBeTruthy();
  });

  it('shows the time and no marker for an upcoming match', async () => {
    await renderWithProviders(
      <MatchRow homeTeam="TTV A" awayTeam="TTV B" status="scheduled" time="18:30" highlightTeam="TTV A" />,
    );

    expect(await screen.findByText('18:30')).toBeTruthy();
    expect(screen.queryByText('S')).toBeNull();
  });

  it('labels a running match with the word Live next to the dot', async () => {
    await renderWithProviders(
      <MatchRow homeTeam="TTV A" awayTeam="TTV B" homeScore="3" awayScore="1" status="live" />,
    );

    expect(await screen.findByText('Live')).toBeTruthy();
  });
});
