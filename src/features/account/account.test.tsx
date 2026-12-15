import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { requestPasswordReset, resetPassword } from '@/src/api/auth';
import { ApiError } from '@/src/api/client';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { RequestPasswordResetView, ResetPasswordView } from './index';

const mockPush = jest.fn();

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/src/api/auth', () => ({ requestPasswordReset: jest.fn(), resetPassword: jest.fn() }));

const requestMock = jest.mocked(requestPasswordReset);
const resetMock = jest.mocked(resetPassword);

describe('RequestPasswordResetView', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows an error on the field for an empty address and does not call the backend', async () => {
    await renderWithProviders(<RequestPasswordResetView />);

    await fireEvent.press(await screen.findByText('Link anfordern'));

    expect(requestMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Diese E-Mail-Adresse ist ungültig/)).toBeTruthy();
  });

  it('shows the sent notice and the way on to the code entry', async () => {
    requestMock.mockResolvedValue(undefined as never);
    await renderWithProviders(<RequestPasswordResetView />);

    await fireEvent.changeText(await screen.findByLabelText('E-Mail'), ' max@example.test ');
    await fireEvent.press(screen.getByText('Link anfordern'));

    expect(await screen.findByText(/wurde eine E-Mail verschickt/)).toBeTruthy();
    expect(requestMock).toHaveBeenCalledWith({ email: 'max@example.test' });

    await fireEvent.press(screen.getByText('Ich habe schon einen Code/Link'));
    expect(mockPush).toHaveBeenCalledWith('/reset-password');
  });
});

describe('ResetPasswordView', () => {
  beforeEach(() => jest.clearAllMocks());

  async function fill(token: string, password: string, confirm: string) {
    await fireEvent.changeText(await screen.findByLabelText('Token oder Link'), token);
    await fireEvent.changeText(screen.getByLabelText('Neues Passwort'), password);
    await fireEvent.changeText(screen.getByLabelText('Passwort bestätigen'), confirm);
    await fireEvent.press(screen.getByText('Passwort speichern'));
  }

  it('flags passwords that do not match on the confirm field', async () => {
    await renderWithProviders(<ResetPasswordView />);

    await fill('abc', 'longenough1', 'different1');

    expect(await screen.findByText('Die Passwörter stimmen nicht überein.')).toBeTruthy();
    expect(resetMock).not.toHaveBeenCalled();
  });

  it('sends the token taken from a pasted link and shows the success banner', async () => {
    resetMock.mockResolvedValue(undefined as never);
    await renderWithProviders(<ResetPasswordView />);

    await fill('tttracker://reset-password?token=XYZ', 'longenough1', 'longenough1');

    await waitFor(() => expect(resetMock).toHaveBeenCalledWith({ token: 'XYZ', password: 'longenough1' }));
    expect(await screen.findByText(/Dein Passwort wurde geändert/)).toBeTruthy();
  });

  it('offers a new link when the token is invalid', async () => {
    resetMock.mockRejectedValue(new ApiError('bad', 400, 'INVALID_RESET_TOKEN'));
    await renderWithProviders(<ResetPasswordView token="old" />);

    await fill('old', 'longenough1', 'longenough1');

    expect(await screen.findByText(/ungültig oder abgelaufen/)).toBeTruthy();
    expect(screen.getByText('Link anfordern')).toBeTruthy();
  });
});
