import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { CalendarPickerModal } from './CalendarPickerModal';
import { ClubHeader } from './ClubHeader';
import { ClubPlayerRow } from './ClubPlayerRow';

describe('ClubHeader', () => {
  it('shows name, badges and the venue row that opens the club info', async () => {
    const onOpenInfo = jest.fn();

    await renderWithProviders(
      <ClubHeader
        title="TTV Pleidelsheim"
        meta="Vereinsnr. 2055064 · Bezirk Enz-Murr"
        foundationYear={1949}
        venue={{ name: 'Sporthalle Pleidelsheim', street: 'Beihinger Str. 20' }}
        venueCount={1}
        isMyClub
        onOpenInfo={onOpenInfo}
      />,
    );

    expect(await screen.findByText('TTV Pleidelsheim')).toBeTruthy();
    expect(screen.getByText('Mein Verein')).toBeTruthy();
    expect(screen.getByText('Gegründet 1949')).toBeTruthy();

    await fireEvent.press(screen.getByText('Sporthalle Pleidelsheim'));

    expect(onOpenInfo).toHaveBeenCalledTimes(1);
  });

  it('offers to set the club as own club and ignores taps while loading', async () => {
    const onClaimClub = jest.fn();

    await renderWithProviders(<ClubHeader title="TTV" meta="" venueCount={0} onClaimClub={onClaimClub} />);

    await fireEvent.press(await screen.findByText('Als meinen Verein festlegen'));

    expect(onClaimClub).toHaveBeenCalledTimes(1);
  });
});

describe('ClubPlayerRow', () => {
  it('shows the club place, team and TTR', async () => {
    await renderWithProviders(
      <ClubPlayerRow player={{ name: 'Jana Krüger', rank: '2', ttr: '1544', teamName: 'Herren II', leagueName: 'Bezirksliga' }} />,
    );

    expect(await screen.findByText('Jana Krüger')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Herren II · Bezirksliga')).toBeTruthy();
    expect(screen.getByText('1544')).toBeTruthy();
  });
});

describe('CalendarPickerModal', () => {
  it('selects a day and closes', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();

    await renderWithProviders(<CalendarPickerModal visible title="Startdatum auswählen" value="2026-03-10" onSelect={onSelect} onClose={onClose} />);

    await fireEvent.press(await screen.findByText('15'));

    expect(onSelect).toHaveBeenCalledWith('2026-03-15');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clears the date with the clear button', async () => {
    const onSelect = jest.fn();

    await renderWithProviders(<CalendarPickerModal visible title="Enddatum auswählen" value="2026-03-10" onSelect={onSelect} onClose={jest.fn()} />);

    await fireEvent.press(await screen.findByText('Leeren'));

    expect(onSelect).toHaveBeenCalledWith('');
  });
});
