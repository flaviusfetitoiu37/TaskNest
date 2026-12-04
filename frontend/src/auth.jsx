import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getSession, saveSession, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getSession()?.user ?? null);

  const startSession = useCallback((session) => {
    saveSession(session);
    setUser(session.user);
  }, []);

  const login = useCallback(
    async (email, password) => {
      startSession(await api('/api/auth/login', { method: 'POST', body: { email, password } }));
    },
    [startSession],
  );

  const register = useCallback(
    async (name, email, password) => {
      startSession(await api('/api/auth/register', { method: 'POST', body: { name, email, password } }));
    },
    [startSession],
  );

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const value = useMemo(
    () => ({ user, isAdmin: user?.role === 'Admin', login, register, logout }),
    [user, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
