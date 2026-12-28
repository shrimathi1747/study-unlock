import express from 'express';
import { SocialTask } from '../models/SocialTask.js';
import { UserProgress } from '../models/UserProgress.js';
import { MAIN_TASK_ORDER, serializeMainProgress } from '../utils/progressSerializer.js';
import { getWaitSeconds } from '../utils/validators.js';

const router = express.Router();

async function getOrCreateProgress(visitorId) {
  let doc = await UserProgress.findOne({ visitorId });
  if (!doc) {
    doc = await UserProgress.create({ visitorId });
  }
  return doc;
}

// Get main gate tasks and user progress
router.get('/main', async (req, res, next) => {
  try {
    const [socialTasks, progressDoc] = await Promise.all([
      SocialTask.find({ isActive: true }).sort({ order: 1 }).lean(),
      getOrCreateProgress(req.visitorId),
    ]);

    res.json(serializeMainProgress(socialTasks, progressDoc, Date.now()));
  } catch (err) {
    next(err);
  }
});

// Start a main sequential task countdown
router.post('/main/:taskKey/start', async (req, res, next) => {
  try {
    const { taskKey } = req.params;
    const taskIndex = MAIN_TASK_ORDER.indexOf(taskKey);
    if (taskIndex === -1) {
      return res.status(400).json({ error: `Invalid task key: ${taskKey}` });
    }

    const [socialTasks, progressDoc] = await Promise.all([
      SocialTask.find({ isActive: true }).sort({ order: 1 }).lean(),
      getOrCreateProgress(req.visitorId),
    ]);

    const taskConfig = socialTasks.find((t) => t.key === taskKey);
    if (!taskConfig) {
      return res.status(404).json({ error: 'Task configuration not found.' });
    }

    const currentState = progressDoc.mainTasks[taskKey];

    // If already completed, return current state cleanly
    if (currentState?.status === 'completed') {
      return res.json(serializeMainProgress(socialTasks, progressDoc, Date.now()));
    }

    // Ensure all previous tasks are completed
    for (let i = 0; i < taskIndex; i++) {
      const prevKey = MAIN_TASK_ORDER[i];
      if (progressDoc.mainTasks[prevKey]?.status !== 'completed') {
        return res.status(403).json({
          error: `Please complete Step ${i + 1} (${prevKey.toUpperCase()}) first.`,
          code: 'STEP_LOCKED',
        });
      }
    }

    // Prevent starting multiple tasks concurrently
    const otherRunning = MAIN_TASK_ORDER.find(
      (k) => k !== taskKey && progressDoc.mainTasks[k]?.status === 'in_progress'
    );
    if (otherRunning) {
      return res.status(409).json({
        error: `Please finish the active ${otherRunning.toUpperCase()} countdown first.`,
        code: 'ANOTHER_TASK_ACTIVE',
      });
    }

    // If already in progress, return existing timer without resetting it
    if (currentState?.status === 'in_progress' && currentState.unlockAt) {
      return res.json(serializeMainProgress(socialTasks, progressDoc, Date.now()));
    }

    const now = new Date();
    const waitSeconds = getWaitSeconds(taskConfig.waitSeconds);
    const unlockAt = new Date(now.getTime() + waitSeconds * 1000);

    progressDoc.mainTasks[taskKey] = {
      status: 'in_progress',
      startedAt: now,
      unlockAt,
      completedAt: null,
    };
    progressDoc.markModified('mainTasks');
    await progressDoc.save();

    res.json(serializeMainProgress(socialTasks, progressDoc, now.getTime()));
  } catch (err) {
    next(err);
  }
});

// Complete a main sequential task after server timer validation
router.post('/main/:taskKey/complete', async (req, res, next) => {
  try {
    const { taskKey } = req.params;
    const taskIndex = MAIN_TASK_ORDER.indexOf(taskKey);
    if (taskIndex === -1) {
      return res.status(400).json({ error: `Invalid task key: ${taskKey}` });
    }

    const [socialTasks, progressDoc] = await Promise.all([
      SocialTask.find({ isActive: true }).sort({ order: 1 }).lean(),
      getOrCreateProgress(req.visitorId),
    ]);

    const currentState = progressDoc.mainTasks[taskKey];

    if (currentState?.status === 'completed') {
      return res.json(serializeMainProgress(socialTasks, progressDoc, Date.now()));
    }

    // Validate previous tasks
    for (let i = 0; i < taskIndex; i++) {
      const prevKey = MAIN_TASK_ORDER[i];
      if (progressDoc.mainTasks[prevKey]?.status !== 'completed') {
        return res.status(403).json({
          error: `Cannot skip sequential steps. Complete ${prevKey.toUpperCase()} first.`,
          code: 'STEP_LOCKED',
        });
      }
    }

    if (currentState?.status !== 'in_progress' || !currentState.unlockAt) {
      return res.status(400).json({
        error: 'This task timer has not been started yet.',
        code: 'TASK_NOT_STARTED',
      });
    }

    const nowMs = Date.now();
    const unlockAtMs = new Date(currentState.unlockAt).getTime();
    if (nowMs < unlockAtMs) {
      const remainingSeconds = Math.ceil((unlockAtMs - nowMs) / 1000);
      return res.status(400).json({
        error: `Please wait ${remainingSeconds} more second(s) before verifying.`,
        code: 'TIMER_NOT_FINISHED',
        remainingSeconds,
      });
    }

    progressDoc.mainTasks[taskKey].status = 'completed';
    progressDoc.mainTasks[taskKey].completedAt = new Date(nowMs);

    const allDone = MAIN_TASK_ORDER.every(
      (k) => progressDoc.mainTasks[k]?.status === 'completed'
    );
    if (allDone && !progressDoc.mainGateCompletedAt) {
      progressDoc.mainGateCompletedAt = new Date(nowMs);
    }

    progressDoc.markModified('mainTasks');
    await progressDoc.save();

    res.json(serializeMainProgress(socialTasks, progressDoc, nowMs));
  } catch (err) {
    next(err);
  }
});

export default router;
