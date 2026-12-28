import express from 'express';
import { Category } from '../models/Category.js';
import { UserProgress } from '../models/UserProgress.js';
import {
  CATEGORY_TASK_ORDER,
  serializeCategoryProgress,
} from '../utils/progressSerializer.js';
import { getWaitSeconds } from '../utils/validators.js';

const router = express.Router();

async function requireMainGate(req, res, next) {
  try {
    let progressDoc = await UserProgress.findOne({ visitorId: req.visitorId });
    if (!progressDoc) {
      progressDoc = await UserProgress.create({ visitorId: req.visitorId });
    }

    if (!progressDoc.isMainGateCompleted()) {
      return res.status(403).json({
        error: 'Complete all 3 steps on the Home Page to unlock the Category Dashboard.',
        code: 'MAIN_GATE_LOCKED',
      });
    }

    req.progressDoc = progressDoc;
    next();
  } catch (err) {
    next(err);
  }
}

// List categories with independent user progress summary
router.get('/', requireMainGate, async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ order: 1 }).lean();
    const progressDoc = req.progressDoc;

    const data = categories.map((cat) => {
      const catState = progressDoc.categoryProgress?.get(cat.slug) || {};
      const likeDone = catState?.like?.status === 'completed';
      const commentDone = catState?.comment?.status === 'completed';
      const completedCount = (likeDone ? 1 : 0) + (commentDone ? 1 : 0);

      return {
        slug: cat.slug,
        name: cat.name,
        subtitle: cat.subtitle,
        description: cat.description,
        icon: cat.icon,
        order: cat.order,
        completedCount,
        totalTasks: 2,
        materialsUnlocked: likeDone && commentDone,
      };
    });

    res.json({ categories: data, mainGateCompleted: true });
  } catch (err) {
    next(err);
  }
});

// Get single category task gate status
router.get('/:slug/progress', requireMainGate, async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const category = await Category.findOne({ slug, isActive: true }).lean();
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    res.json(serializeCategoryProgress(category, req.progressDoc, Date.now()));
  } catch (err) {
    next(err);
  }
});

// Start a category task countdown (LIKE -> COMMENT)
router.post('/:slug/tasks/:taskKey/start', requireMainGate, async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { taskKey } = req.params;
    const taskIndex = CATEGORY_TASK_ORDER.indexOf(taskKey);

    if (taskIndex === -1) {
      return res.status(400).json({ error: `Invalid category task key: ${taskKey}` });
    }

    const category = await Category.findOne({ slug, isActive: true }).lean();
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const taskConfig = (category.tasks || []).find((t) => t.key === taskKey);
    if (!taskConfig) {
      return res.status(404).json({ error: 'Task configuration not found.' });
    }

    const progressDoc = req.progressDoc;
    const catState = progressDoc.categoryProgress.get(slug) || {
      like: { status: 'not_started', startedAt: null, unlockAt: null, completedAt: null },
      comment: { status: 'not_started', startedAt: null, unlockAt: null, completedAt: null },
      unlockedAt: null,
    };

    const currentState = catState[taskKey];

    if (currentState?.status === 'completed') {
      return res.json(serializeCategoryProgress(category, progressDoc, Date.now()));
    }

    // Strict sequence enforcement
    for (let i = 0; i < taskIndex; i++) {
      const prevKey = CATEGORY_TASK_ORDER[i];
      if (catState[prevKey]?.status !== 'completed') {
        return res.status(403).json({
          error: `Please complete ${prevKey.toUpperCase()} first.`,
          code: 'STEP_LOCKED',
        });
      }
    }

    // Prevent concurrent timers within the category
    const otherRunning = CATEGORY_TASK_ORDER.find(
      (k) => k !== taskKey && catState[k]?.status === 'in_progress'
    );
    if (otherRunning) {
      return res.status(409).json({
        error: `Please finish the active ${otherRunning.toUpperCase()} countdown first.`,
        code: 'ANOTHER_TASK_ACTIVE',
      });
    }

    if (currentState?.status === 'in_progress' && currentState.unlockAt) {
      return res.json(serializeCategoryProgress(category, progressDoc, Date.now()));
    }

    const now = new Date();
    const waitSeconds = getWaitSeconds(taskConfig.waitSeconds);
    const unlockAt = new Date(now.getTime() + waitSeconds * 1000);

    catState[taskKey] = {
      status: 'in_progress',
      startedAt: now,
      unlockAt,
      completedAt: null,
    };

    progressDoc.categoryProgress.set(slug, catState);
    progressDoc.markModified('categoryProgress');
    await progressDoc.save();

    res.json(serializeCategoryProgress(category, progressDoc, now.getTime()));
  } catch (err) {
    next(err);
  }
});

// Complete a category task after server timer validation
router.post('/:slug/tasks/:taskKey/complete', requireMainGate, async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { taskKey } = req.params;
    const taskIndex = CATEGORY_TASK_ORDER.indexOf(taskKey);

    if (taskIndex === -1) {
      return res.status(400).json({ error: `Invalid category task key: ${taskKey}` });
    }

    const category = await Category.findOne({ slug, isActive: true }).lean();
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const progressDoc = req.progressDoc;
    const catState = progressDoc.categoryProgress.get(slug);

    if (!catState) {
      return res.status(400).json({
        error: 'This task timer has not been started yet.',
        code: 'TASK_NOT_STARTED',
      });
    }

    const currentState = catState[taskKey];

    if (currentState?.status === 'completed') {
      return res.json(serializeCategoryProgress(category, progressDoc, Date.now()));
    }

    for (let i = 0; i < taskIndex; i++) {
      const prevKey = CATEGORY_TASK_ORDER[i];
      if (catState[prevKey]?.status !== 'completed') {
        return res.status(403).json({
          error: `Cannot skip steps. Complete ${prevKey.toUpperCase()} first.`,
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

    catState[taskKey].status = 'completed';
    catState[taskKey].completedAt = new Date(nowMs);

    const allDone = CATEGORY_TASK_ORDER.every(
      (k) => catState[k]?.status === 'completed'
    );
    if (allDone && !catState.unlockedAt) {
      catState.unlockedAt = new Date(nowMs);
    }

    progressDoc.categoryProgress.set(slug, catState);
    progressDoc.markModified('categoryProgress');
    await progressDoc.save();

    res.json(serializeCategoryProgress(category, progressDoc, nowMs));
  } catch (err) {
    next(err);
  }
});

export default router;
