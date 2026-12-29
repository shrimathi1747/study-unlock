import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  HIDDEN_WAIT_MS,
  PHONE_REGEX,
  createEmptyConfig,
} from '../lib/constants';
import {
  checkPhoneRegistered,
  fetchProgressFromCloud,
  incrementVisitorCount,
  markPage1CompleteInCloud,
  registerPhone,
  saveProgressToCloud,
  subscribePublicConfig,
} from '../firebase/services';

const STORAGE_KEY = 'tn_exam_unlock_session_v2';

const EMPTY_EXAMS = {
  'tnusrb-pc': { commentTappedAt: null, likeTappedAt: null },
  'tnusrb-si': { commentTappedAt: null, likeTappedAt: null },
  tnpsc: { commentTappedAt: null, likeTappedAt: null },
};

const EMPTY_SESSION = {
  phone: '',
  phoneHash: '',
  isAuthenticated: false,
  isReturningUser: false,
  instagramTappedAt: null,
  youtubeTappedAt: null,
  telegramTappedAt: null,
  page1Completed: false,
  exams: EMPTY_EXAMS,
};

function loadLocalSession() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_SESSION;
    const parsed = JSON.parse(raw);
    const mergedExams = { ...EMPTY_EXAMS };
    for (const key of Object.keys(parsed.exams || {})) {
      mergedExams[key] = {
        commentTappedAt: parsed.exams[key]?.commentTappedAt || null,
        likeTappedAt: parsed.exams[key]?.likeTappedAt || null,
      };
    }
    return {
      ...EMPTY_SESSION,
      ...parsed,
      exams: mergedExams,
    };
  } catch {
    return EMPTY_SESSION;
  }
}

function persistLocalSession(session) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeProgress(local, cloud) {
  if (!cloud) return local;
  const pickEarlier = (a, b) => {
    if (a && b) return Math.min(a, b);
    return a || b || null;
  };
  const allExamKeys = new Set([
    ...Object.keys(EMPTY_EXAMS),
    ...Object.keys(local.exams || {}),
    ...Object.keys(cloud.exams || {}),
  ]);
  const exams = {};
  for (const id of allExamKeys) {
    exams[id] = {
      commentTappedAt: pickEarlier(
        local.exams?.[id]?.commentTappedAt,
        cloud.exams?.[id]?.commentTappedAt
      ),
      likeTappedAt: pickEarlier(
        local.exams?.[id]?.likeTappedAt,
        cloud.exams?.[id]?.likeTappedAt
      ),
    };
  }
  return {
    ...local,
    instagramTappedAt: pickEarlier(local.instagramTappedAt, cloud.instagramTappedAt),
    youtubeTappedAt: pickEarlier(local.youtubeTappedAt, cloud.youtubeTappedAt),
    telegramTappedAt: pickEarlier(local.telegramTappedAt, cloud.telegramTappedAt),
    page1Completed: Boolean(local.page1Completed || cloud.page1Completed),
    exams,
  };
}

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [config, setConfig] = useState(createEmptyConfig);
  const [visitorCount, setVisitorCount] = useState(null);
  const [visitorLoading, setVisitorLoading] = useState(true);
  const [session, setSession] = useState(() => loadLocalSession());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const incrementedRef = useRef(false);
  const cloudMarkedRef = useRef(false);

  // Subscribe to real-time config from Firestore
  useEffect(() => {
    const unsub = subscribePublicConfig((nextConfig) => {
      setConfig(nextConfig);
    });
    return unsub;
  }, []);

  // Increment visitor count on EVERY page visit (including repeat visits by the same person)
  // Guarded with useRef only so React StrictMode doesn't double-count the same single page load.
  useEffect(() => {
    if (incrementedRef.current) return;
    incrementedRef.current = true;

    let active = true;
    incrementVisitorCount()
      .then((count) => {
        if (active) setVisitorCount(count);
      })
      .finally(() => {
        if (active) setVisitorLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist session to localStorage on every update
  useEffect(() => {
    persistLocalSession(session);
  }, [session]);

  // Restore any cloud progress when user returns with an existing session
  useEffect(() => {
    if (!session.isAuthenticated || !session.phoneHash) return;
    let active = true;
    fetchProgressFromCloud(session.phoneHash).then((cloud) => {
      if (!active || !cloud) return;
      setSession((prev) => {
        const merged = mergeProgress(prev, cloud);
        return merged;
      });
    });
    return () => {
      active = false;
    };
  }, [session.isAuthenticated, session.phoneHash]);

  // Quiet hidden timer tick + immediate wake-up when user switches back from Instagram/YouTube/Telegram
  useEffect(() => {
    const syncClock = () => setNowMs(Date.now());
    const interval = window.setInterval(syncClock, 500);
    window.addEventListener('focus', syncClock);
    window.addEventListener('pageshow', syncClock);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
      window.removeEventListener('pageshow', syncClock);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  // Derive step completion purely from timestamps (10s wait; shows loading window if user returns early)
  const instagramDone = Boolean(
    session.page1Completed ||
    (session.instagramTappedAt && nowMs - session.instagramTappedAt >= HIDDEN_WAIT_MS)
  );
  const youtubeDone = Boolean(
    session.page1Completed ||
    (instagramDone &&
      session.youtubeTappedAt &&
      nowMs - session.youtubeTappedAt >= HIDDEN_WAIT_MS)
  );
  const telegramDone = Boolean(
    session.page1Completed ||
    (youtubeDone &&
      session.telegramTappedAt &&
      nowMs - session.telegramTappedAt >= HIDDEN_WAIT_MS)
  );

  // Detect if any Page 1 step is currently inside its 10s wait window (triggers loading window overlay)
  const activeMainLoading = useMemo(() => {
    if (!session.isAuthenticated || session.isReturningUser || session.page1Completed) {
      return null;
    }
    if (session.instagramTappedAt && nowMs - session.instagramTappedAt < HIDDEN_WAIT_MS) {
      return { key: 'instagram', label: 'Checking Instagram...' };
    }
    if (
      instagramDone &&
      session.youtubeTappedAt &&
      nowMs - session.youtubeTappedAt < HIDDEN_WAIT_MS
    ) {
      return { key: 'youtube', label: 'Checking YouTube...' };
    }
    if (
      youtubeDone &&
      session.telegramTappedAt &&
      nowMs - session.telegramTappedAt < HIDDEN_WAIT_MS
    ) {
      return { key: 'telegram', label: 'Checking Telegram...' };
    }
    return null;
  }, [
    session.isAuthenticated,
    session.isReturningUser,
    session.page1Completed,
    session.instagramTappedAt,
    session.youtubeTappedAt,
    session.telegramTappedAt,
    instagramDone,
    youtubeDone,
    nowMs,
  ]);

  const page1AllStepsDone = Boolean(
    session.isAuthenticated && (session.page1Completed || telegramDone)
  );

  // Sync page1Completed to Firestore once all 3 steps complete
  useEffect(() => {
    if (!session.isAuthenticated || !telegramDone || cloudMarkedRef.current) return;
    cloudMarkedRef.current = true;
    if (!session.page1Completed) {
      setSession((prev) => {
        const updated = { ...prev, page1Completed: true };
        saveProgressToCloud(prev.phoneHash, updated);
        return updated;
      });
    }
    markPage1CompleteInCloud(session.phone, session.phoneHash);
  }, [session.isAuthenticated, session.page1Completed, session.phone, session.phoneHash, telegramDone]);

  const signUpWithPhone = useCallback(async (rawPhone) => {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!PHONE_REGEX.test(clean)) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }

    const res = await registerPhone(clean);
    cloudMarkedRef.current = false;

    if (res.alreadyRegistered) {
      const nextSession = {
        ...EMPTY_SESSION,
        phone: clean,
        phoneHash: res.phoneHash,
        isAuthenticated: true,
        isReturningUser: true,
        page1Completed: true,
      };
      const cloud = await fetchProgressFromCloud(res.phoneHash);
      const merged = mergeProgress(nextSession, cloud);
      merged.page1Completed = true;
      setSession(merged);
      persistLocalSession(merged);
      return { alreadyRegistered: true };
    }

    const nextSession = {
      ...EMPTY_SESSION,
      phone: clean,
      phoneHash: res.phoneHash,
      isAuthenticated: true,
      isReturningUser: false,
      page1Completed: false,
    };
    setSession(nextSession);
    persistLocalSession(nextSession);
    saveProgressToCloud(res.phoneHash, nextSession);
    return { alreadyRegistered: false };
  }, []);

  const logInWithPhone = useCallback(async (rawPhone) => {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!PHONE_REGEX.test(clean)) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }

    const res = await checkPhoneRegistered(clean);
    if (!res.exists) {
      throw new Error('Mobile number not found. Please Sign Up first.');
    }

    const nextSession = {
      ...EMPTY_SESSION,
      phone: clean,
      phoneHash: res.phoneHash,
      isAuthenticated: true,
      isReturningUser: true,
      page1Completed: true,
    };
    const cloud = await fetchProgressFromCloud(res.phoneHash);
    const merged = mergeProgress(nextSession, cloud);
    merged.page1Completed = true;
    setSession(merged);
    persistLocalSession(merged);
    return { success: true };
  }, []);

  const tapMainStep = useCallback(
    (stepKey) => {
      const fieldMap = {
        instagram: 'instagramTappedAt',
        youtube: 'youtubeTappedAt',
        telegram: 'telegramTappedAt',
      };
      const field = fieldMap[stepKey];
      if (!field) return;

      // Enforce strict sequential order on Page 1
      if (stepKey === 'youtube' && !instagramDone) return;
      if (stepKey === 'telegram' && !youtubeDone) return;

      const now = Date.now();
      setNowMs(now);
      setSession((prev) => {
        if (prev[field]) return prev;
        const updated = { ...prev, [field]: now };
        persistLocalSession(updated);
        saveProgressToCloud(prev.phoneHash, updated);
        return updated;
      });
    },
    [instagramDone, youtubeDone]
  );

  // Page 2 strict sequential helpers: Comment -> (10s) -> Like -> (10s) -> Open
  const isExamCommentDone = useCallback(
    (examId) => {
      const tappedAt = session.exams?.[examId]?.commentTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt >= HIDDEN_WAIT_MS);
    },
    [session.exams, nowMs]
  );

  const isExamLikeDone = useCallback(
    (examId) => {
      if (!isExamCommentDone(examId)) return false;
      const tappedAt = session.exams?.[examId]?.likeTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt >= HIDDEN_WAIT_MS);
    },
    [isExamCommentDone, session.exams, nowMs]
  );

  const tapExamAction = useCallback(
    (examId, action) => {
      if (action === 'like' && !isExamCommentDone(examId)) return;

      const field = action === 'comment' ? 'commentTappedAt' : 'likeTappedAt';
      const now = Date.now();
      setNowMs(now);
      setSession((prev) => {
        const currentExam = prev.exams?.[examId] || { commentTappedAt: null, likeTappedAt: null };
        if (currentExam[field]) return prev;
        const updated = {
          ...prev,
          exams: {
            ...prev.exams,
            [examId]: {
              ...currentExam,
              [field]: now,
            },
          },
        };
        persistLocalSession(updated);
        saveProgressToCloud(prev.phoneHash, updated);
        return updated;
      });
    },
    [isExamCommentDone]
  );

  const isExamOpenEnabled = useCallback(
    (examId) => isExamLikeDone(examId),
    [isExamLikeDone]
  );

  // Detect if any exam action on Page 2 (including newly added dynamic courses) is inside its 10s wait window
  const activeExamLoading = useMemo(() => {
    const courseIds = new Set([
      ...(config.courses || []).map((c) => c.id),
      ...Object.keys(session.exams || {}),
    ]);
    for (const id of courseIds) {
      const entry = session.exams?.[id];
      if (!entry) continue;
      if (entry.commentTappedAt && nowMs - entry.commentTappedAt < HIDDEN_WAIT_MS) {
        return { examId: id, action: 'comment', label: 'Checking Comment...' };
      }
      if (
        entry.commentTappedAt &&
        nowMs - entry.commentTappedAt >= HIDDEN_WAIT_MS &&
        entry.likeTappedAt &&
        nowMs - entry.likeTappedAt < HIDDEN_WAIT_MS
      ) {
        return { examId: id, action: 'like', label: 'Checking Like...' };
      }
    }
    return null;
  }, [config.courses, session.exams, nowMs]);

  const signOutUser = useCallback(() => {
    cloudMarkedRef.current = false;
    setSession(EMPTY_SESSION);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(
    () => ({
      config,
      visitorCount,
      visitorLoading,
      session,
      instagramDone,
      youtubeDone,
      telegramDone,
      page1AllStepsDone,
      activeMainLoading,
      activeExamLoading,
      signUpWithPhone,
      logInWithPhone,
      tapMainStep,
      tapExamAction,
      isExamCommentDone,
      isExamLikeDone,
      isExamOpenEnabled,
      signOutUser,
    }),
    [
      config,
      visitorCount,
      visitorLoading,
      session,
      instagramDone,
      youtubeDone,
      telegramDone,
      page1AllStepsDone,
      activeMainLoading,
      activeExamLoading,
      signUpWithPhone,
      logInWithPhone,
      tapMainStep,
      tapExamAction,
      isExamCommentDone,
      isExamLikeDone,
      isExamOpenEnabled,
      signOutUser,
    ]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
