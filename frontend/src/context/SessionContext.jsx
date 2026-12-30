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
  'tnusrb-pc': { commentTappedAt: null, commentUrl: '', likeTappedAt: null, likeUrl: '' },
  'tnusrb-si': { commentTappedAt: null, commentUrl: '', likeTappedAt: null, likeUrl: '' },
  tnpsc: { commentTappedAt: null, commentUrl: '', likeTappedAt: null, likeUrl: '' },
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
        commentUrl: String(parsed.exams[key]?.commentUrl || '').trim(),
        likeTappedAt: parsed.exams[key]?.likeTappedAt || null,
        likeUrl: String(parsed.exams[key]?.likeUrl || '').trim(),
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
    const l = local.exams?.[id] || {};
    const c = cloud.exams?.[id] || {};
    // Prefer the most recent tap for each action so re-completing a new link syncs properly
    const pickLatestAction = (localAt, localUrl, cloudAt, cloudUrl) => {
      const lTime = Number(localAt) || 0;
      const cTime = Number(cloudAt) || 0;
      if (lTime === 0 && cTime === 0) return { tappedAt: null, url: '' };
      if (lTime >= cTime) return { tappedAt: lTime, url: String(localUrl || '').trim() };
      return { tappedAt: cTime, url: String(cloudUrl || '').trim() };
    };
    const comment = pickLatestAction(
      l.commentTappedAt,
      l.commentUrl,
      c.commentTappedAt,
      c.commentUrl
    );
    const like = pickLatestAction(
      l.likeTappedAt,
      l.likeUrl,
      c.likeTappedAt,
      c.likeUrl
    );
    exams[id] = {
      commentTappedAt: comment.tappedAt,
      commentUrl: comment.url,
      likeTappedAt: like.tappedAt,
      likeUrl: like.url,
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

  // Helper: check whether a user's saved tap is still valid for the CURRENT admin link
  // If the admin changed the Comment or Like URL after the user tapped it, this returns false
  // so ALL users (even already-registered ones) must complete the new link again.
  const isTapValidForCurrentLink = useCallback(
    (examId, action) => {
      const entry = session.exams?.[examId] || {};
      const cfgExam = config.exams?.[examId] || {};
      const tappedAt =
        action === 'comment' ? entry.commentTappedAt : entry.likeTappedAt;
      if (!tappedAt) return false;

      const savedUrl = String(
        action === 'comment' ? entry.commentUrl : entry.likeUrl
      ).trim();
      const currentUrl = String(
        action === 'comment' ? cfgExam.commentUrl : cfgExam.likeUrl
      ).trim();
      const updatedAt = Number(
        action === 'comment' ? cfgExam.commentUpdatedAt : cfgExam.likeUpdatedAt
      ) || 0;

      // If admin updated the link after this user's tap timestamp -> must redo!
      if (updatedAt > 0 && tappedAt < updatedAt) return false;

      // If the URL the user completed differs from the current configured URL -> must redo!
      if (savedUrl !== currentUrl && (updatedAt > 0 || savedUrl !== '')) {
        return false;
      }

      return true;
    },
    [session.exams, config.exams]
  );

  // Page 2 strict sequential helpers: Comment -> (10s) -> Like -> (10s) -> Open
  const isExamCommentDone = useCallback(
    (examId) => {
      if (!isTapValidForCurrentLink(examId, 'comment')) return false;
      const tappedAt = session.exams?.[examId]?.commentTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt >= HIDDEN_WAIT_MS);
    },
    [isTapValidForCurrentLink, session.exams, nowMs]
  );

  const isExamLikeDone = useCallback(
    (examId) => {
      if (!isExamCommentDone(examId)) return false;
      if (!isTapValidForCurrentLink(examId, 'like')) return false;
      const tappedAt = session.exams?.[examId]?.likeTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt >= HIDDEN_WAIT_MS);
    },
    [isExamCommentDone, isTapValidForCurrentLink, session.exams, nowMs]
  );

  const tapExamAction = useCallback(
    (examId, action) => {
      if (action === 'like' && !isExamCommentDone(examId)) return;

      const cfgExam = config.exams?.[examId] || {};
      const currentUrl = String(
        action === 'comment' ? cfgExam.commentUrl : cfgExam.likeUrl
      ).trim();
      const field = action === 'comment' ? 'commentTappedAt' : 'likeTappedAt';
      const urlField = action === 'comment' ? 'commentUrl' : 'likeUrl';
      const updatedAt = Number(
        action === 'comment' ? cfgExam.commentUpdatedAt : cfgExam.likeUpdatedAt
      ) || 0;

      const now = Date.now();
      setNowMs(now);
      setSession((prev) => {
        const currentExam = prev.exams?.[examId] || {
          commentTappedAt: null,
          commentUrl: '',
          likeTappedAt: null,
          likeUrl: '',
        };
        const existingAt = currentExam[field];
        const existingUrl = String(currentExam[urlField] || '').trim();
        const isStillCurrent =
          Boolean(existingAt) &&
          !(updatedAt > 0 && existingAt < updatedAt) &&
          !(existingUrl !== currentUrl && (updatedAt > 0 || existingUrl !== ''));

        // Keep existing timestamp only if user already tapped THIS exact link version
        if (isStillCurrent) return prev;

        const nextExam = {
          ...currentExam,
          [field]: now,
          [urlField]: currentUrl,
        };

        // If the user is re-doing a changed Comment link, also reset Like so sequence stays Comment -> Like -> Open
        if (action === 'comment') {
          const likeValid =
            Boolean(currentExam.likeTappedAt) &&
            !(
              (Number(cfgExam.likeUpdatedAt) || 0) > 0 &&
              currentExam.likeTappedAt < Number(cfgExam.likeUpdatedAt)
            ) &&
            String(currentExam.likeUrl || '').trim() ===
              String(cfgExam.likeUrl || '').trim();
          if (!likeValid) {
            nextExam.likeTappedAt = null;
            nextExam.likeUrl = '';
          } else {
            // Even if Like URL didn't change, force re-tapping Like after re-commenting
            nextExam.likeTappedAt = null;
            nextExam.likeUrl = '';
          }
        }

        const updated = {
          ...prev,
          exams: {
            ...prev.exams,
            [examId]: nextExam,
          },
        };
        persistLocalSession(updated);
        saveProgressToCloud(prev.phoneHash, updated);
        return updated;
      });
    },
    [isExamCommentDone, config.exams]
  );

  const isExamCommentChecking = useCallback(
    (examId) => {
      if (!isTapValidForCurrentLink(examId, 'comment')) return false;
      const tappedAt = session.exams?.[examId]?.commentTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt < HIDDEN_WAIT_MS);
    },
    [isTapValidForCurrentLink, session.exams, nowMs]
  );

  const isExamLikeChecking = useCallback(
    (examId) => {
      if (!isExamCommentDone(examId)) return false;
      if (!isTapValidForCurrentLink(examId, 'like')) return false;
      const tappedAt = session.exams?.[examId]?.likeTappedAt;
      return Boolean(tappedAt && nowMs - tappedAt < HIDDEN_WAIT_MS);
    },
    [isExamCommentDone, isTapValidForCurrentLink, session.exams, nowMs]
  );

  const isExamOpenEnabled = useCallback(
    (examId) => isExamLikeDone(examId),
    [isExamLikeDone]
  );

  // Detect if any exam action on Page 2 (for the CURRENT link version) is inside its 10s wait window
  const activeExamLoading = useMemo(() => {
    const courseIds = new Set([
      ...(config.courses || []).map((c) => c.id),
      ...Object.keys(session.exams || {}),
    ]);
    for (const id of courseIds) {
      const entry = session.exams?.[id];
      if (!entry) continue;
      if (
        isTapValidForCurrentLink(id, 'comment') &&
        entry.commentTappedAt &&
        nowMs - entry.commentTappedAt < HIDDEN_WAIT_MS
      ) {
        return { examId: id, action: 'comment', label: 'Checking Comment...' };
      }
      if (
        isTapValidForCurrentLink(id, 'comment') &&
        entry.commentTappedAt &&
        nowMs - entry.commentTappedAt >= HIDDEN_WAIT_MS &&
        isTapValidForCurrentLink(id, 'like') &&
        entry.likeTappedAt &&
        nowMs - entry.likeTappedAt < HIDDEN_WAIT_MS
      ) {
        return { examId: id, action: 'like', label: 'Checking Like...' };
      }
    }
    return null;
  }, [config.courses, session.exams, isTapValidForCurrentLink, nowMs]);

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
      isExamCommentChecking,
      isExamLikeChecking,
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
      isExamCommentChecking,
      isExamLikeChecking,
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
