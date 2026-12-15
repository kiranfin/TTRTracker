import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { OnboardingScreen } from './OnboardingScreen';

const mockOnboarding = {
  hasPlayer: false,
  playerName: null as string | null,
  clubName: null as string | null,
  playerPickerOpen: false,
  setPlayerPickerOpen: jest.fn(),
  clubPickerOpen: false,
  setClubPickerOpen: jest.fn(),
  selectPlayer: jest.fn(),
  selectClub: jest.fn(),
  myttConnected: false,
  connectMytt: jest.fn(),
  accent: '#1a5cd6',
  selectAccent: jest.fn(),
  finish: jest.fn(() => Promise.resolve()),
};

jest.mock('@/src/features/onboarding/useOnboarding', () => ({ useOnboarding: () => mockOnboarding }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/src/components/PlayerPickerSheet', () => ({ PlayerPickerSheet: () => null }));
jest.mock('@/src/components/ClubPickerSheet', () => ({ ClubPickerSheet: () => null }));
jest.mock('@/src/features/legal/components', () => ({ LegalSheet: () => null }));

describe('OnboardingScreen', () => {
  beforeEach(() => {
    Object.assign(mockOnboarding, { hasPlayer: false, playerName: null, clubName: null, myttConnected: false });
    jest.clearAllMocks();
  });

  it('welcomes with the app name and offers the profile, myTischtennis and accent steps', async () => {
    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);

    expect(await screen.findByText('MyTTR Tracker')).toBeTruthy();
    expect(screen.getByText('Spielerprofil')).toBeTruthy();
    expect(screen.getByText('Bei myTischtennis anmelden')).toBeTruthy();
    expect(screen.getByLabelText('Tischblau').props.accessibilityState.selected).toBe(true);
  });

  it('saves the light color of a tapped accent preset', async () => {
    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);

    await fireEvent.press(await screen.findByLabelText('Hallengrün'));

    expect(mockOnboarding.selectAccent).toHaveBeenCalledWith('#11753a');
  });

  it('offers to skip only while nothing is chosen', async () => {
    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);
    expect(await screen.findByText('Überspringen')).toBeTruthy();

    Object.assign(mockOnboarding, { hasPlayer: true, playerName: 'Max Müller' });
    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);

    expect(screen.getAllByText('Ausgewählt').length).toBeGreaterThan(0);
  });

  it('finishes with "Los geht\'s"', async () => {
    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);

    await fireEvent.press(await screen.findByText("Los geht's"));

    expect(mockOnboarding.finish).toHaveBeenCalled();
  });

  it('hides the sign in button once myTischtennis is connected', async () => {
    Object.assign(mockOnboarding, { myttConnected: true });

    await renderWithProviders(<OnboardingScreen onFinished={jest.fn()} />);

    expect(await screen.findByText('Verbunden')).toBeTruthy();
    expect(screen.queryByText('Bei myTischtennis anmelden')).toBeNull();
  });
});
