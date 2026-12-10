import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api, clearToken, getToken, setToken } from "./api";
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        if (token) {
          const me = await api.getMe();
          setUser(me);
        }
      } catch {
        await clearToken();
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function login(email: string, password: string) {
    const result = await api.login(email, password);
    await setToken(result.token);
    setUser(result.user);
  }

  async function signInWithCode(email: string, code: string) {
    const result = await api.verifyLoginCode(email, code);
    await setToken(result.token);
    setUser(result.user);
  }

  async function signup(name: string, email: string, password: string) {
    const result = await api.signup(name, email, password);
    await setToken(result.token);
    setUser(result.user);
  }

  async function deleteAccount() {
    await api.deleteAccount();
    // The server already removed sessions and push tokens; clear this device too.
    await Promise.all([clearToken(), forgetPushToken(), clearRecentlyViewed(), clearRecipeCache()]);
    setUser(null);
  }

  async function logout() {
    // Stop pushes to this device while the session can still authorise it.
    await disablePushForThisDevice();
    // Revoke the session server-side first (needs the token), but never let a
    // network failure keep the user signed in on this device.
    await api.logout().catch(() => {});
    // Saved copies can include this account's private recipes.
    await Promise.all([clearToken(), clearRecipeCache()]);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signInWithCode, signup, logout, deleteAccount, refreshUser: setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
