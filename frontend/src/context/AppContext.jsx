import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [config, setConfig] = useState({
    siteName: 'Study Unlock',
    tagline: 'Complete quick sequential steps to unlock curated exam study materials.',
    videoTitle: 'How to Unlock Your Free Study Materials',
    videoDescription: 'Watch this quick guide to learn how the 3-step unlock gate and category material hubs work.',
    videoUrl: '',
    videoPosterUrl: '',
  });
  const [visitors, setVisitors] = useState({
    uniqueVisitors: null,
    totalVisits: null,
    loading: true,
  });
  const [mainGateCompleted, setMainGateCompleted] = useState(false);
  const [bootLoaded, setBootLoaded] = useState(false);
  const visitedRef = useRef(false);

  const refreshConfig = useCallback(async () => {
    try {
      const data = await apiRequest('/api/public/config');
      if (data) setConfig(data);
    } catch {
      // Keep defaults gracefully
    }
  }, []);

  const refreshVisitorCount = useCallback(async () => {
    try {
      const data = await apiRequest('/api/visitors/count');
      setVisitors({
        uniqueVisitors: data.uniqueVisitors,
        totalVisits: data.totalVisits,
        loading: false,
      });
    } catch {
      setVisitors((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  const refreshMainStatus = useCallback(async () => {
    try {
      const data = await apiRequest('/api/progress/main');
      setMainGateCompleted(Boolean(data.mainGateCompleted));
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      // Ensure visitor session cookie is established before querying progress
      const configPromise = refreshConfig();

      if (!visitedRef.current) {
        visitedRef.current = true;
        try {
          const data = await apiRequest('/api/visitors/visit', { method: 'POST' });
          if (active) {
            setVisitors({
              uniqueVisitors: data.uniqueVisitors,
              totalVisits: data.totalVisits,
              loading: false,
            });
          }
        } catch {
          if (active) {
            setVisitors((prev) => ({ ...prev, loading: false }));
          }
        }
      }

      await Promise.all([configPromise, refreshMainStatus()]);
      if (active) setBootLoaded(true);
    }

    bootstrap();

    // Gently poll live visitor count every 30 seconds
    const timer = window.setInterval(refreshVisitorCount, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refreshConfig, refreshMainStatus, refreshVisitorCount]);

  return (
    <AppContext.Provider
      value={{
        config,
        visitors,
        mainGateCompleted,
        setMainGateCompleted,
        bootLoaded,
        refreshConfig,
        refreshVisitorCount,
        refreshMainStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
