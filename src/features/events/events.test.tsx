import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../test/renderWithProviders';
import type { EventDetail } from '@/src/types/events';
import EventDetailScreen from '../../../app/(tabs)/event/[id]';
import { EventRow } from './components';

const mockOpenReservation = jest.fn();
const mockDetail = {
  event: null as EventDetail | null,
  loading: false,
  error: null as string | null,
  reload: jest.fn(),
  dayLabel: 'Samstag, 19. Dezember',
  timeLabel: '22:00 bis 05:00',
  openReservation: mockOpenReservation,
  openU18Form: jest.fn(),
};

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('./hooks/useEventDetail', () => ({ useEventDetail: () => mockDetail }));

const baseEvent: EventDetail = {
  id: '1',
  title: 'Weihnachtsparty',
  date: '2026-12-19',
  startTime: '22:00',
  endTime: '05:00',
  endsNextDay: true,
  weekday: 'Sa',
  rawDateText: '',
  imageUrl: null,
  detailUrl: 'https://example.test/1',
  reservationUrl: null,
  u18Url: 'https://example.test/u18',
  description: 'Drei Floors und Live-DJs.',
  prices: [{ label: 'Eintritt bis 23 Uhr', value: '8 €' }],
};

describe('EventRow', () => {
  it('shows title and subtitle and reacts to a press', async () => {
    const onPress = jest.fn();

    await renderWithProviders(<EventRow event={baseEvent} subtitle="22:00 bis 05:00" onPress={onPress} />);
    await fireEvent.press(await screen.findByText('Weihnachtsparty'));

    expect(screen.getByText('22:00 bis 05:00')).toBeTruthy();
    expect(onPress).toHaveBeenCalled();
  });
});

describe('EventDetailScreen', () => {
  beforeEach(() => Object.assign(mockDetail, { event: baseEvent, loading: false, error: null }));

  it('shows date, prices and description', async () => {
    await renderWithProviders(<EventDetailScreen />);

    expect(await screen.findByText('Weihnachtsparty')).toBeTruthy();
    expect(screen.getByText('Samstag, 19. Dezember · 22:00 bis 05:00')).toBeTruthy();
    expect(screen.getByText('Eintritt bis 23 Uhr')).toBeTruthy();
    expect(screen.getByText('8 €')).toBeTruthy();
    expect(screen.getByText('Drei Floors und Live-DJs.')).toBeTruthy();
  });

  it('opens the reservation from the primary button when there is one', async () => {
    Object.assign(mockDetail, { event: { ...baseEvent, reservationUrl: 'https://example.test/r' } });

    await renderWithProviders(<EventDetailScreen />);
    await fireEvent.press(await screen.findByText('VIP-Tische reservieren'));

    expect(screen.getByText('U18-Formular')).toBeTruthy();
    expect(mockOpenReservation).toHaveBeenCalled();
  });

  it('shows the error with a retry action', async () => {
    Object.assign(mockDetail, { event: null, error: 'Events konnten nicht geladen werden' });

    await renderWithProviders(<EventDetailScreen />);
    await fireEvent.press(await screen.findByText('Erneut versuchen'));

    expect(screen.getByText('Events konnten nicht geladen werden')).toBeTruthy();
    expect(mockDetail.reload).toHaveBeenCalled();
  });
});
