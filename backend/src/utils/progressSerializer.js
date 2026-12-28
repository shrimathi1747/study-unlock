import { getWaitSeconds } from './validators.js';

export const MAIN_TASK_ORDER = ['instagram', 'youtube', 'telegram'];
export const CATEGORY_TASK_ORDER = ['like', 'comment'];

export function computeTaskView(taskConfig, rawState, previousCompleted, anyOtherInProgress, nowMs) {
  const status = rawState?.status || 'not_started';
  const waitSeconds = getWaitSeconds(taskConfig?.waitSeconds);

  let uiStatus = 'locked';
  let remainingSeconds = 0;

  if (status === 'completed') {
    uiStatus = 'completed';
  } else if (status === 'in_progress') {
    const unlockAtMs = rawState?.unlockAt ? new Date(rawState.unlockAt).getTime() : nowMs;
    const remainingMs = Math.max(0, unlockAtMs - nowMs);
    remainingSeconds = Math.ceil(remainingMs / 1000);
    uiStatus = remainingMs === 0 ? 'ready_to_verify' : 'in_progress';
  } else if (!previousCompleted) {
    uiStatus = 'locked';
  } else if (anyOtherInProgress) {
    uiStatus = 'blocked';
  } else {
    uiStatus = 'active';
  }

  return {
    key: taskConfig.key,
    order: taskConfig.order,
    title: taskConfig.title,
    description: taskConfig.description,
    buttonLabel: taskConfig.buttonLabel,
    url: taskConfig.url || '',
    hasUrl: Boolean(taskConfig.url && taskConfig.url.trim()),
    waitSeconds,
    status,
    uiStatus,
    startedAt: rawState?.startedAt || null,
    unlockAt: rawState?.unlockAt || null,
    completedAt: rawState?.completedAt || null,
    remainingSeconds,
  };
}

export function serializeMainProgress(socialTasks, progressDoc, nowMs = Date.now()) {
  const ordered = [...socialTasks].sort((a, b) => a.order - b.order);
  const activeInProgressKey = MAIN_TASK_ORDER.find(
    (k) => progressDoc?.mainTasks?.[k]?.status === 'in_progress'
  ) || null;

  let prevDone = true;
  const tasks = ordered.map((taskCfg) => {
    const rawState = progressDoc?.mainTasks?.[taskCfg.key];
    const otherRunning = Boolean(activeInProgressKey && activeInProgressKey !== taskCfg.key);
    const view = computeTaskView(taskCfg, rawState, prevDone, otherRunning, nowMs);
    prevDone = prevDone && rawState?.status === 'completed';
    return view;
  });

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const mainGateCompleted = MAIN_TASK_ORDER.every(
    (k) => progressDoc?.mainTasks?.[k]?.status === 'completed'
  );

  return {
    serverTime: nowMs,
    checkingDelayMs: Number(process.env.CHECKING_DELAY_MS) || 1800,
    activeInProgressKey,
    completedCount,
    totalTasks: tasks.length,
    mainGateCompleted,
    mainGateCompletedAt: progressDoc?.mainGateCompletedAt || null,
    tasks,
  };
}

export function serializeCategoryProgress(categoryDoc, progressDoc, nowMs = Date.now()) {
  const catState = progressDoc?.categoryProgress?.get(categoryDoc.slug) || {};
  const ordered = [...(categoryDoc.tasks || [])].sort((a, b) => a.order - b.order);

  const activeInProgressKey = CATEGORY_TASK_ORDER.find(
    (k) => catState?.[k]?.status === 'in_progress'
  ) || null;

  let prevDone = true;
  const tasks = ordered.map((taskCfg) => {
    const rawState = catState?.[taskCfg.key];
    const otherRunning = Boolean(activeInProgressKey && activeInProgressKey !== taskCfg.key);
    const view = computeTaskView(taskCfg, rawState, prevDone, otherRunning, nowMs);
    prevDone = prevDone && rawState?.status === 'completed';
    return view;
  });

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const materialsUnlocked =
    Boolean(progressDoc?.isMainGateCompleted?.()) &&
    catState?.like?.status === 'completed' &&
    catState?.comment?.status === 'completed';

  return {
    serverTime: nowMs,
    checkingDelayMs: Number(process.env.CHECKING_DELAY_MS) || 1800,
    category: {
      slug: categoryDoc.slug,
      name: categoryDoc.name,
      subtitle: categoryDoc.subtitle,
      description: categoryDoc.description,
      icon: categoryDoc.icon,
    },
    activeInProgressKey,
    completedCount,
    totalTasks: tasks.length,
    materialsUnlocked,
    unlockedAt: catState?.unlockedAt || null,
    tasks,
  };
}
