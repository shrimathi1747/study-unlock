import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/config';
import { adminSignIn, adminSignOut, checkIsAdmin } from '../firebase/services';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminUser(null);
        setLoading(false);
        return;
      }

      const ok = await checkIsAdmin(user.uid);
      setAdminUser(ok ? user : null);
      setLoading(false);
    });

    return unsub;
  }, []);

  const login = useCallback(async (email, password) => {
    const user = await adminSignIn(email, password);
    setAdminUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    await adminSignOut();
    setAdminUser(null);
  }, []);

  return (
    <AdminAuthContext.Provider value={{ adminUser, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
