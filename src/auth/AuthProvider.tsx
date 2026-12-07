import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';

import {
    deleteAppUser,
    getCurrentAppUser,
    loginAppUser,
    logoutAppUser,
    registerAppUser,
    setUserEmail,
    type AppUser,
} from '../api/auth';
import { subscribeApiTarget } from '../api/apiTarget';
import { ApiError } from '../api/client';

// Nur ein abgelehnter Token wird gelöscht, nicht schon bei Netzwerkfehlern
async function clearTokenIfRejected(error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
        await logoutAppUser();
    }
}

type AuthContextValue = {
    user: AppUser | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (params: { username: string; password: string }) => Promise<AppUser>;
    register: (params: { username: string; password: string; email?: string }) => Promise<AppUser>;
    setEmail: (email: string) => Promise<AppUser>;
    logout: () => Promise<void>;
    deleteAccount: (password: string) => Promise<void>;
    refreshUser: () => Promise<AppUser | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<AppUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        try {
            const currentUser = await getCurrentAppUser();
            setUser(currentUser);
            return currentUser;
        } catch (error) {
            setUser(null);
            await clearTokenIfRejected(error);
            return null;
        }
    }, []);

    useEffect(() => {
        return subscribeApiTarget(() => {
            setUser(null);
            refreshUser().catch(() => undefined);
        });
    }, [refreshUser]);

    useEffect(() => {
        let mounted = true;

        async function bootstrap() {
            try {
                const currentUser = await getCurrentAppUser();

                if (mounted) {
                    setUser(currentUser);
                }
            } catch (error) {
                if (mounted) {
                    setUser(null);
                }

                await clearTokenIfRejected(error);
            } finally {
                if (mounted) {
                    setIsLoading(false);
                }
            }
        }

        bootstrap();

        return () => {
            mounted = false;
        };
    }, []);

    const login = useCallback(async (params: { username: string; password: string }) => {
        const loggedInUser = await loginAppUser(params);
        setUser(loggedInUser);
        return loggedInUser;
    }, []);

    const register = useCallback(
        async (params: { username: string; password: string; email?: string }) => {
            const registeredUser = await registerAppUser(params);
            setUser(registeredUser);
            return registeredUser;
        },
        []
    );

    const setEmail = useCallback(async (email: string) => {
        const updatedUser = await setUserEmail({ email });
        setUser(updatedUser);
        return updatedUser;
    }, []);

    const logout = useCallback(async () => {
        await logoutAppUser();
        setUser(null);
    }, []);

    const deleteAccount = useCallback(async (password: string) => {
        await deleteAppUser(password);
        setUser(null);
    }, []);

    const value = useMemo<AuthContextValue>(
        () => ({
            user,
            isLoading,
            isAuthenticated: Boolean(user),
            login,
            register,
            setEmail,
            logout,
            deleteAccount,
            refreshUser,
        }),
        [user, isLoading, login, register, setEmail, logout, deleteAccount, refreshUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth muss innerhalb von AuthProvider verwendet werden.');
    }

    return context;
}