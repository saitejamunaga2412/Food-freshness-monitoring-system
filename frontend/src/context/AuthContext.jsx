import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  apiRequest,
  getStoredToken,
  getStoredUser,
  setAuthStorage,
  clearAuthStorage
} from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [sessionMessage, setSessionMessage] = useState('');

  const logout = useCallback((message = '') => {
    clearAuthStorage();
    setToken(null);
    setUser(null);
    if (message) setSessionMessage(message);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setLoading(false);
      return null;
    }

    try {
      const data = await apiRequest('/api/auth/me', { skipAuthRedirect: true });
      if (data?.user) {
        setUser(data.user);
        setAuthStorage(currentToken, data.user);
        return data.user;
      }
      return null;
    } catch (err) {
      if (err.status === 401) {
        logout('Your session expired. Please sign in again.');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpired = () => {
      logout('Your session expired. Please sign in again.');
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, [logout]);

  const login = async (email, password) => {
    setSessionMessage('');
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ email, password })
    });
    setAuthStorage(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async ({ name, email, password, role }) => {
    setSessionMessage('');
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ name, email, password, role })
    });
    if (data.token && data.user) {
      setAuthStorage(data.token, data.user);
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  };

  const updateProfile = async (payload) => {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    if (data.user) {
      setUser(data.user);
      setAuthStorage(getStoredToken(), data.user);
    }
    return data;
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    sessionMessage,
    clearSessionMessage: () => setSessionMessage(''),
    login,
    register,
    logout,
    updateProfile,
    refreshUser
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
