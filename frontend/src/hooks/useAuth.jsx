import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api, { setSessionExpiredHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();

  const fetchUser = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/api/auth/me');
      setUser(res.data.user);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        setUser(null);
      } else {
        setError('Unable to verify session');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Session expired (401 on a protected call): drop user state and all
  // cached data so no stale content survives the redirect to /login.
  useEffect(() => {
    const unregister = setSessionExpiredHandler(() => {
      setUser(null);
      queryClient.clear();
    });
    return unregister;
  }, [queryClient]);

  useEffect(() => {
    void fetchUser();
  }, [fetchUser]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Even if the request fails, clear local state so the user is logged out
    } finally {
      setUser(null);
      // Clear all cached repository/analysis data from previous user
      queryClient.clear();
      window.location.replace('/');
    }
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ user, loading, error, refetch: fetchUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
