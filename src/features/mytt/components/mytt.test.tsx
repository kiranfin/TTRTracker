import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '../../../../test/renderWithProviders';
import { MyttConnectView } from './MyttConnectView';

const mockConnect = {
  status: 'login' as 'login' | 'saving' | 'preparing' | 'error',
  message: null as string | null,
  attempt: 0,
  onNavigationStateChange: jest.fn(),
  saveNow: jest.fn(),
  retry: jest.fn(),
};

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('../hooks/useMyttConnect', () => ({ useMyttConnect: () => mockConnect }));

describe('MyttConnectView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(mockConnect, { status: 'login', message: null });
  });

  it('saves the login with "Ich bin angemeldet" and reloads with "Neu laden"', async () => {
    await renderWithProviders(<MyttConnectView />);

    await fireEvent.press(await screen.findByText('Ich bin angemeldet'));
    await fireEvent.press(screen.getByText('Neu laden'));

    expect(mockConnect.saveNow).toHaveBeenCalled();
    expect(mockConnect.retry).toHaveBeenCalled();
  });

  it('shows the error with a retry while the login cannot be saved', async () => {
    Object.assign(mockConnect, { status: 'error', message: 'Keine myTischtennis-Cookies gefunden. Bitte erneut anmelden.' });

    await renderWithProviders(<MyttConnectView />);
    await fireEvent.press(await screen.findByText('Erneut versuchen'));

    expect(screen.getByText(/Keine myTischtennis-Cookies/)).toBeTruthy();
    expect(mockConnect.retry).toHaveBeenCalled();
  });
});
