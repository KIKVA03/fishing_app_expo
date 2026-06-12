import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { AuthUser } from '../types/fishing';

const SESSION_KEY = 'fishing_app_auth_v1';
const USERS_DB_KEY = 'fishing_app_users_v1';
const REHYDRATION_TIMEOUT_MS = 3000;
const MOCK_API_LATENCY_MS = 600;

const AVATAR_POOL = ['🎣', '🐟', '🐠', '🦈', '🐡', '⚓', '🛶', '🪝'];

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

interface StoredUser extends AuthUser {
  password: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthModalVisible: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<AuthUser>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const toPublicUser = ({ password: _password, ...publicUser }: StoredUser): AuthUser =>
  publicUser;

// AsyncStorage acts as a lightweight simulated remote user database.
async function loadUsersDb(): Promise<StoredUser[]> {
  try {
    const raw = await AsyncStorage.getItem(USERS_DB_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

async function saveUsersDb(users: StoredUser[]): Promise<void> {
  await AsyncStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Safety fallback: never keep the app stuck on the loader if storage stalls.
    const fallback = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, REHYDRATION_TIMEOUT_MS);

    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (!cancelled && raw) {
          setUser(JSON.parse(raw) as AuthUser);
        }
      } catch {
        // Corrupted session — continue as guest.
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

  const persistSession = useCallback(async (nextUser: AuthUser) => {
    setUser(nextUser);
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalVisible(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalVisible(false), []);

  const login = useCallback(
    async (email: string, password: string) => {
      await wait(MOCK_API_LATENCY_MS);
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new Error('შეავსეთ ყველა ველი');
      }
      const users = await loadUsersDb();
      const match = users.find(
        (candidate) =>
          candidate.email === normalizedEmail && candidate.password === password
      );
      if (!match) {
        throw new Error('ელ-ფოსტა ან პაროლი არასწორია');
      }
      await persistSession(toPublicUser(match));
    },
    [persistSession]
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      await wait(MOCK_API_LATENCY_MS);
      const normalizedUsername = username.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (normalizedUsername.length < 3) {
        throw new Error('მომხმარებლის სახელი უნდა იყოს მინიმუმ 3 სიმბოლო');
      }
      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        throw new Error('ელ-ფოსტის ფორმატი არასწორია');
      }
      if (password.length < 6) {
        throw new Error('პაროლი უნდა იყოს მინიმუმ 6 სიმბოლო');
      }

      const users = await loadUsersDb();
      if (users.some((candidate) => candidate.email === normalizedEmail)) {
        throw new Error('ეს ელ-ფოსტა უკვე რეგისტრირებულია');
      }
      if (
        users.some(
          (candidate) =>
            candidate.username.toLowerCase() === normalizedUsername.toLowerCase()
        )
      ) {
        throw new Error('ეს სახელი უკვე დაკავებულია');
      }

      const newUser: StoredUser = {
        id: generateId(),
        username: normalizedUsername,
        email: normalizedEmail,
        avatar: AVATAR_POOL[Math.floor(Math.random() * AVATAR_POOL.length)],
        total_catches: 0,
        createdAt: new Date().toISOString(),
        password,
      };
      await saveUsersDb([...users, newUser]);
      await persistSession(toPublicUser(newUser));
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    setUser(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  }, []);

  const updateUser = useCallback(
    async (patch: Partial<AuthUser>) => {
      if (!user) return;
      const nextUser: AuthUser = { ...user, ...patch };
      await persistSession(nextUser);
      const users = await loadUsersDb();
      const updatedDb = users.map((candidate) =>
        candidate.id === nextUser.id
          ? { ...candidate, ...nextUser, password: candidate.password }
          : candidate
      );
      await saveUsersDb(updatedDb);
    },
    [persistSession, user]
  );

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
