import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError, clearToken, getToken, setToken } from "./api";
import { disablePushForThisDevice, forgetPushToken } from "./push";
import { clearRecipeCache } from "./recipe-cache";
import { clearRecentlyViewed } from "./recently-viewed";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  /** Passwordless: sign in (or finish sign-up) with the emailed 6-digit code. */
  signInWithCode: (email: string, code: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Permanently deletes the account on the server, then signs out locally. */
  deleteAccount: () => Promise<void>;
  refreshUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Last signed-in user, so the app opens signed in at once, and offline. */
const USER_KEY = "cookroots_user";

async function readCachedUser(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    const parsed = raw ? (JSON.parse(raw) as User) : null;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

function cacheUser(user: User | null) {
  (user ? AsyncStorage.setItem(USER_KEY, JSON.stringify(user)) : AsyncStorage.removeItem(USER_KEY)).catch(() => {});
}

/** Only a 401 means the session is really over; offline or a server error is not. */
function isSessionRejected(err: unknown) {
  return err instanceof ApiError && err.status === 401;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  /** Sets the user and remembers it for the next launch. */
  const applyUser = useCallback((next: User | null) => {
    setUser(next);
    cacheUser(next);
  }, []);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (!token) {
        cacheUser(null);
        setLoading(false);
        return;
      }

      // Show the remembered account straight away, then confirm with the server.
      const cached = await readCachedUser();
      if (cached) {
        setUser(cached);
        setLoading(false);
      }

      try {
        const me = await api.getMe();
        // Ignore the answer if they signed out while it was on its way.
        if (await getToken()) applyUser(me);
      } catch (err) {
        if (isSessionRejected(err)) {
          // Logged out elsewhere, expired or revoked: sign out on this device.
          await clearToken();
          applyUser(null);
        }
        // Offline / server trouble: keep the token (and the cached user, if
        // any) so the user stays signed in and it is retried next launch.
      } finally {
        setLoading(false);
      }
    })();
  }, [applyUser]);

  async function login(email: string, password: string) {
    const result = await api.login(email, password);
    await setToken(result.token);
    applyUser(result.user);
  }

  async function signInWithCode(email: string, code: string) {
    const result = await api.verifyLoginCode(email, code);
    await setToken(result.token);
    applyUser(result.user);
  }

  async function signup(name: string, email: string, password: string) {
    const result = await api.signup(name, email, password);
    await setToken(result.token);
    applyUser(result.user);
  }

  async function deleteAccount() {
    await api.deleteAccount();
    // The server already removed sessions and push tokens; clear this device too.
    await Promise.all([clearToken(), forgetPushToken(), clearRecentlyViewed(), clearRecipeCache()]);
    applyUser(null);
  }

  async function logout() {
    // Stop pushes to this device while the session can still authorise it.
    await disablePushForThisDevice();
    // Revoke the session server-side first (needs the token), but never let a
    // network failure keep the user signed in on this device.
    await api.logout().catch(() => {});
    // Saved copies can include this account's private recipes.
    await Promise.all([clearToken(), clearRecipeCache()]);
    applyUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signInWithCode, signup, logout, deleteAccount, refreshUser: applyUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
