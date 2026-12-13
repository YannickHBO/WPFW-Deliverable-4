import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth.js';
import { onSessionEnded } from '../api/client.js';

const AuthContext = createContext(null);

/**
 * Shares who is signed in with the whole app. React only knows this because the API says so: the cookie is
 * HttpOnly, and nothing about the account is kept in the browser's storage.
 *
 * `user` is undefined while we are still asking, null when nobody is signed in, and otherwise the account.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);

  async function refreshUser(signal) {
    try {
      setUser(await authApi.getMe(signal));
    } catch {
      // 401 = nobody is signed in. Without an answer from the API, nobody can do anything anyway.
      if (!signal?.aborted) setUser(null);
    }
  }

  // At start-up, so also after refreshing the page: ask the API whether the cookie still works.
  useEffect(() => {
    const controller = new AbortController();
    refreshUser(controller.signal);
    return () => controller.abort();
  }, []);

  // Any request can find out that the session has ended, for example because the role was changed.
  useEffect(() => onSessionEnded(() => setUser(null)), []);

  async function login(credentials) {
    await authApi.login(credentials);
    await refreshUser();
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
  }

  // Only decides which buttons are shown. The API checks the role itself on every write.
  const canEdit = user?.roles.some((role) => ['Editor', 'Admin'].includes(role)) ?? false;

  return <AuthContext.Provider value={{ user, canEdit, login, logout, refreshUser }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
