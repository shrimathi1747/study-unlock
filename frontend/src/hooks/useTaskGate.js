import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';
import { useToast } from '../components/ToastProvider';

export function useTaskGate({
  fetchUrl,
  startUrlFor,
  completeUrlFor,
  onSync,
  onTaskCompleted,
  onAccessDenied,
}) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingKey, setStartingKey] = useState(null);
  const [checkingKey, setCheckingKey] = useState(null);
  const [remainingMap, setRemainingMap] = useState({});
  const clockOffsetRef = useRef(0);
  const verifyingKeyRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyServerState = useCallback(
    (payload) => {
      if (!mountedRef.current || !payload) return;
      if (payload.serverTime) {
        clockOffsetRef.current = payload.serverTime - Date.now();
      }
      setData(payload);

      const nextRemaining = {};
      for (const t of payload.tasks || []) {
        if (t.status === 'in_progress' && t.unlockAt) {
          const nowServer = Date.now() + clockOffsetRef.current;
          const leftMs = Math.max(0, new Date(t.unlockAt).getTime() - nowServer);
          nextRemaining[t.key] = Math.ceil(leftMs / 1000);
        } else {
          nextRemaining[t.key] = 0;
        }
      }
      setRemainingMap(nextRemaining);
      if (onSync) onSync(payload);
    },
    [onSync]
  );

  const loadState = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await apiRequest(fetchUrl);
      applyServerState(payload);
    } catch (err) {
      if (err.status === 403 && onAccessDenied) {
        onAccessDenied(err);
        return;
      }
      if (mountedRef.current) {
        setError(err.message || 'Failed to load tasks.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [fetchUrl, applyServerState, onAccessDenied]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const verifyTask = useCallback(
    async (task) => {
      if (verifyingKeyRef.current === task.key) return;
      verifyingKeyRef.current = task.key;
      if (mountedRef.current) setCheckingKey(task.key);

      const delayMs = data?.checkingDelayMs ?? 1800;

      try {
        await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        if (!mountedRef.current) return;

        const updated = await apiRequest(completeUrlFor(task.key), {
          method: 'POST',
        });

        if (!mountedRef.current) return;
        applyServerState(updated);
        toast.success(`${task.title} completed! Next step unlocked.`);
        if (onTaskCompleted) onTaskCompleted(task, updated);
      } catch (err) {
        if (!mountedRef.current) return;
        if (err.data?.code === 'TIMER_NOT_FINISHED') {
          await loadState();
        } else {
          toast.error(err.message || 'Could not verify task completion.');
        }
      } finally {
        verifyingKeyRef.current = null;
        if (mountedRef.current) setCheckingKey(null);
      }
    },
    [data?.checkingDelayMs, completeUrlFor, applyServerState, toast, onTaskCompleted, loadState]
  );

  // Tick countdown every 250ms whenever any task is in_progress
  useEffect(() => {
    const activeTask = (data?.tasks || []).find(
      (t) => t.status === 'in_progress' && t.unlockAt
    );
    if (!activeTask) return;

    const tick = () => {
      const nowServer = Date.now() + clockOffsetRef.current;
      const unlockAtMs = new Date(activeTask.unlockAt).getTime();
      const leftMs = Math.max(0, unlockAtMs - nowServer);
      const seconds = Math.ceil(leftMs / 1000);

      setRemainingMap((prev) => {
        if (prev[activeTask.key] === seconds) return prev;
        return { ...prev, [activeTask.key]: seconds };
      });

      if (leftMs <= 0 && verifyingKeyRef.current !== activeTask.key) {
        verifyTask(activeTask);
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [data?.tasks, verifyTask]);

  const startTask = useCallback(
    async (task) => {
      if (!task || startingKey || checkingKey) return;

      // Open external link synchronously on user click to satisfy popup blockers
      if (task.hasUrl && task.url) {
        window.open(task.url, '_blank', 'noopener,noreferrer');
      } else {
        toast.warning(
          `No external link configured yet for ${task.title}. Starting the ${task.waitSeconds}s timer so you can preview the flow. Admin can add links in /admin.`
        );
      }

      setStartingKey(task.key);
      try {
        const updated = await apiRequest(startUrlFor(task.key), {
          method: 'POST',
        });
        applyServerState(updated);
      } catch (err) {
        toast.error(err.message || 'Unable to start task timer.');
        await loadState();
      } finally {
        if (mountedRef.current) setStartingKey(null);
      }
    },
    [startingKey, checkingKey, startUrlFor, applyServerState, toast, loadState]
  );

  // Merge live countdown & checking status into each task object
  const activeBusyKey =
    checkingKey ||
    (data?.tasks || []).find((t) => t.status === 'in_progress')?.key ||
    null;

  const tasks = (data?.tasks || []).map((task) => {
    const isChecking = checkingKey === task.key;
    const isCounting = task.status === 'in_progress' && !isChecking;
    const remainingSeconds = remainingMap[task.key] ?? task.remainingSeconds ?? 0;

    let displayStatus = task.uiStatus;
    if (task.status === 'completed') {
      displayStatus = 'completed';
    } else if (isChecking) {
      displayStatus = 'checking';
    } else if (isCounting) {
      displayStatus = remainingSeconds > 0 ? 'in_progress' : 'checking';
    } else if (activeBusyKey && activeBusyKey !== task.key) {
      displayStatus = 'blocked';
    }

    return {
      ...task,
      displayStatus,
      remainingSeconds,
      isChecking,
      isStarting: startingKey === task.key,
    };
  });

  return {
    data,
    tasks,
    loading,
    error,
    checkingKey,
    activeBusyKey,
    startTask,
    reload: loadState,
  };
}
