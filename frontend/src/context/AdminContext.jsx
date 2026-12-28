import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const data = await apiRequest('/api/admin/me');
      setAdmin(data.admin);
    } catch {
      setAdmin(null);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (email, password) => {
    const data = await apiRequest('/api/admin/login', {
      method: 'POST',
      body: { email, password },
    });
    setAdmin(data.admin);
    return data.admin;
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/admin/logout', { method: 'POST' });
    setAdmin(null);
  }, []);

  return (
    <AdminContext.Provider value={{ admin, checkingAuth, login, logout, checkSession }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
