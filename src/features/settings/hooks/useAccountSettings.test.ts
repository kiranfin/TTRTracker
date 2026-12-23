import { act, renderHook } from '@testing-library/react-native';

import { useAccountSettings } from './useAccountSettings';

const mockRegister = jest.fn();

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/src/features/mytt/utils/sharing', () => ({ resetSharingState: jest.fn() }));
jest.mock('@/src/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    login: jest.fn(),
    register: mockRegister,
    setEmail: jest.fn(),
    logout: jest.fn(),
    deleteAccount: jest.fn(),
  }),
}));

// Returns the translation key so the test can check which rule fired.
const t = (key: string) => key;

describe('useAccountSettings registration', () => {
  beforeEach(() => mockRegister.mockReset());

  it('rejects a too short username before any request', async () => {
    const { result } = await renderHook(() => useAccountSettings(t, jest.fn()));

    await act(async () => result.current.setUsername('a'));
    await act(() => result.current.handleRegister());

    expect(result.current.authMessage).toBe('errors.invalidUsernameLength');
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('rejects a short password', async () => {
    const { result } = await renderHook(() => useAccountSettings(t, jest.fn()));

    await act(async () => {
      result.current.setUsername('anna');
      result.current.setPassword('short');
    });
    await act(() => result.current.handleRegister());

    expect(result.current.authMessage).toBe('errors.passwordTooShort');
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('registers with trimmed values and clears the password', async () => {
    mockRegister.mockResolvedValue({ username: 'anna' });
    const { result } = await renderHook(() => useAccountSettings(t, jest.fn()));

    await act(async () => {
      result.current.setUsername(' anna ');
      result.current.setPassword('longenough');
      result.current.setEmailField(' ');
    });
    await act(() => result.current.handleRegister());

    expect(mockRegister).toHaveBeenCalledWith({ username: 'anna', password: 'longenough', email: undefined });
    expect(result.current.password).toBe('');
  });
});
