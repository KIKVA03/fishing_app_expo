import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  apiGetMe,
  apiLogin,
  apiRegister,
  apiUpdateMe,
  clearAuthToken,
  loadStoredToken,
  setAuthToken,
} from '../lib/api';
import type { AuthUser } from '../types/fishing';

const REHYDRATION_TIMEOUT_MS = 6000;

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthModalVisible: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: { avatar?: string }) => Promise<void>;
  // Re-fetches the user from the server (e.g. after a catch changes total_catches).
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);

  // On launch, restore a saved token and re-fetch the user to validate it.
  useEffect(() => {
    let cancelled = false;
    const fallback = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, REHYDRATION_TIMEOUT_MS);

    (async () => {
      try {
        const token = await loadStoredToken();
        if (token) {
          const me = await apiGetMe();
          if (!cancelled) setUser(me);
        }
      } catch {
        // Invalid/expired token — drop it and continue as guest.
        await clearAuthToken();
      } finally {
        if (!cancelled) {
          clearTimeout(fallback);
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(fallback);
    };
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalVisible(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalVisible(false), []);

  const login = useCallback(async (email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      throw new Error('შეავსეთ ყველა ველი');
    }
    const { token, user: loggedIn } = await apiLogin(trimmedEmail, password);
    await setAuthToken(token);
    setUser(loggedIn);
  }, []);

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const { token, user: created } = await apiRegister(
        username.trim(),
        email.trim().toLowerCase(),
        password
      );
      await setAuthToken(token);
      setUser(created);
    },
    []
  );

  const logout = useCallback(async () => {
    setUser(null);
    await clearAuthToken();
  }, []);

  const updateUser = useCallback(
    async (patch: { avatar?: string }) => {
      const updated = await apiUpdateMe(patch);
      setUser(updated);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiGetMe();
      setUser(me);
    } catch {
      // Ignore transient refresh failures; UI keeps the last known user.
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthModalVisible,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
      updateUser,
      refreshUser,
    }),
    [
      user,
      isLoading,
      isAuthModalVisible,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      logout,
      updateUser,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
