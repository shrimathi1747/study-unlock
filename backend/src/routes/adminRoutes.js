import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { Admin } from '../models/Admin.js';
import { Visitor } from '../models/Visitor.js';
import { UserProgress } from '../models/UserProgress.js';
import { Settings } from '../models/Settings.js';
import { SocialTask } from '../models/SocialTask.js';
import { Category } from '../models/Category.js';
import { Material } from '../models/Material.js';
import { ADMIN_COOKIE_NAME, requireAdmin } from '../middleware/adminAuth.js';
import {
  isValidOptionalHttpUrl,
  isValidOptionalGoogleDriveUrl,
  sanitizeUrl,
  slugifyKey,
} from '../utils/validators.js';

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Admin Login
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, admin.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { sub: admin._id.toString(), role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.cookie(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24,
      path: '/',
    });

    res.json({
      admin: {
        id: admin._id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin Logout
router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// Everything below requires valid admin JWT
router.use(requireAdmin);

router.get('/me', (req, res) => {
  res.json({
    admin: {
      id: req.admin._id,
      email: req.admin.email,
      name: req.admin.name,
      role: req.admin.role,
    },
  });
});

// Change admin password
router.post('/change-password', async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || newPassword.length < 8) {
      return res.status(400).json({
        error: 'Current password is required and new password must be at least 8 characters.',
      });
    }

    const admin = await Admin.findById(req.admin._id);
    const match = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!match) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    await admin.save();

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// Dashboard Statistics
router.get('/stats', async (req, res, next) => {
  try {
    const [
      uniqueVisitors,
      visitAgg,
      totalTrackedUsers,
      instagramDone,
      youtubeDone,
      telegramDone,
      mainGateDone,
      categories,
      allProgress,
      materialsCount,
      configuredMaterialsCount,
    ] = await Promise.all([
      Visitor.countDocuments(),
      Visitor.aggregate([{ $group: { _id: null, totalVisits: { $sum: '$visitCount' } } }]),
      UserProgress.countDocuments(),
      UserProgress.countDocuments({ 'mainTasks.instagram.status': 'completed' }),
      UserProgress.countDocuments({ 'mainTasks.youtube.status': 'completed' }),
      UserProgress.countDocuments({ 'mainTasks.telegram.status': 'completed' }),
      UserProgress.countDocuments({ mainGateCompletedAt: { $ne: null } }),
      Category.find({ isActive: true }).sort({ order: 1 }).lean(),
      UserProgress.find({}, { categoryProgress: 1 }).lean(),
      Material.countDocuments({ isActive: true }),
      Material.countDocuments({ isActive: true, driveUrl: { $ne: '' } }),
    ]);

    const categoryStats = categories.map((cat) => {
      let likeDone = 0;
      let commentDone = 0;
      let unlocked = 0;

      for (const prog of allProgress) {
        const entry = prog.categoryProgress?.[cat.slug];
        if (!entry) continue;
        if (entry.like?.status === 'completed') likeDone += 1;
        if (entry.comment?.status === 'completed') commentDone += 1;
        if (entry.like?.status === 'completed' && entry.comment?.status === 'completed') {
          unlocked += 1;
        }
      }

      return {
        slug: cat.slug,
        name: cat.name,
        likeDone,
        commentDone,
        unlocked,
      };
    });

    const recentVisitors = await Visitor.find()
      .sort({ lastVisitAt: -1 })
      .limit(8)
      .select('visitorId firstVisitAt lastVisitAt visitCount')
      .lean();

    res.json({
      uniqueVisitors,
      totalVisits: visitAgg[0]?.totalVisits || uniqueVisitors,
      totalTrackedUsers,
      materialsCount,
      configuredMaterialsCount,
      funnel: {
        instagramDone,
        youtubeDone,
        telegramDone,
        mainGateDone,
      },
      categoryStats,
      recentVisitors: recentVisitors.map((v) => ({
        id: `${v.visitorId.slice(0, 8)}...`,
        firstVisitAt: v.firstVisitAt,
        lastVisitAt: v.lastVisitAt,
        visitCount: v.visitCount,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Site Settings & Video Header
router.get('/settings', async (req, res, next) => {
  try {
    const settings = await Settings.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { upsert: true, new: true }
    );
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const { siteName, tagline, videoTitle, videoDescription, videoUrl, videoPosterUrl } = req.body || {};

    if (!isValidOptionalHttpUrl(videoUrl) || !isValidOptionalHttpUrl(videoPosterUrl)) {
      return res.status(400).json({ error: 'Video URL and Poster URL must be valid http/https URLs.' });
    }

    const updated = await Settings.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          siteName: String(siteName || 'Study Unlock').trim(),
          tagline: String(tagline || '').trim(),
          videoTitle: String(videoTitle || '').trim(),
          videoDescription: String(videoDescription || '').trim(),
          videoUrl: sanitizeUrl(videoUrl),
          videoPosterUrl: sanitizeUrl(videoPosterUrl),
        },
      },
      { upsert: true, new: true }
    );

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Social Tasks Management
router.get('/social-tasks', async (req, res, next) => {
  try {
    const tasks = await SocialTask.find().sort({ order: 1 }).lean();
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.put('/social-tasks/:key', async (req, res, next) => {
  try {
    const { key } = req.params;
    const { title, description, buttonLabel, url, waitSeconds } = req.body || {};

    if (!isValidOptionalHttpUrl(url)) {
      return res.status(400).json({ error: 'Task URL must be a valid http:// or https:// URL.' });
    }

    const parsedWait = Number(waitSeconds);
    if (!Number.isFinite(parsedWait) || parsedWait < 5 || parsedWait > 120) {
      return res.status(400).json({ error: 'Wait seconds must be between 5 and 120.' });
    }

    const task = await SocialTask.findOneAndUpdate(
      { key },
      {
        $set: {
          title: String(title || '').trim(),
          description: String(description || '').trim(),
          buttonLabel: String(buttonLabel || 'OPEN LINK').trim(),
          url: sanitizeUrl(url),
          waitSeconds: parsedWait,
        },
      },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({ error: 'Social task not found.' });
    }

    res.json({ task });
  } catch (err) {
    next(err);
  }
});

// Categories & Category Task Links
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ order: 1 }).lean();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { name, subtitle, description, isActive } = req.body || {};

    const update = {};
    if (name !== undefined) update.name = String(name).trim();
    if (subtitle !== undefined) update.subtitle = String(subtitle).trim();
    if (description !== undefined) update.description = String(description).trim();
    if (isActive !== undefined) update.isActive = Boolean(isActive);

    const category = await Category.findOneAndUpdate({ slug }, { $set: update }, { new: true });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    res.json({ category });
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:slug/tasks/:taskKey', async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const { taskKey } = req.params;
    const { title, description, buttonLabel, url, waitSeconds } = req.body || {};

    if (!isValidOptionalHttpUrl(url)) {
      return res.status(400).json({ error: 'Task URL must be a valid http:// or https:// URL.' });
    }

    const parsedWait = Number(waitSeconds);
    if (!Number.isFinite(parsedWait) || parsedWait < 5 || parsedWait > 120) {
      return res.status(400).json({ error: 'Wait seconds must be between 5 and 120.' });
    }

    const category = await Category.findOne({ slug });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const task = category.tasks.find((t) => t.key === taskKey);
    if (!task) {
      return res.status(404).json({ error: 'Category task not found.' });
    }

    task.title = String(title || task.title).trim();
    task.description = String(description ?? task.description).trim();
    task.buttonLabel = String(buttonLabel || task.buttonLabel).trim();
    task.url = sanitizeUrl(url);
    task.waitSeconds = parsedWait;

    category.markModified('tasks');
    await category.save();

    res.json({ category });
  } catch (err) {
    next(err);
  }
});

// Materials Management (Google Drive Links)
router.get('/materials', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.categorySlug) {
      filter.categorySlug = String(req.query.categorySlug).toLowerCase();
    }
    const materials = await Material.find(filter)
      .sort({ categorySlug: 1, order: 1, createdAt: 1 })
      .lean();
    res.json({ materials });
  } catch (err) {
    next(err);
  }
});

router.post('/materials', async (req, res, next) => {
  try {
    const categorySlug = String(req.body?.categorySlug || '').toLowerCase().trim();
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const driveUrl = sanitizeUrl(req.body?.driveUrl);
    const order = Number(req.body?.order) || 10;

    if (!categorySlug || !title) {
      return res.status(400).json({ error: 'Category and material title are required.' });
    }

    const categoryExists = await Category.findOne({ slug: categorySlug });
    if (!categoryExists) {
      return res.status(404).json({ error: 'Selected category does not exist.' });
    }

    if (!isValidOptionalGoogleDriveUrl(driveUrl)) {
      return res.status(400).json({
        error: 'Please enter a valid Google Drive link (e.g., https://drive.google.com/...).',
      });
    }

    const baseKey = slugifyKey(title) || `material-${Date.now()}`;
    let slotKey = baseKey;
    const existing = await Material.findOne({ categorySlug, slotKey });
    if (existing) {
      slotKey = `${baseKey}-${Date.now().toString().slice(-4)}`;
    }

    const material = await Material.create({
      categorySlug,
      slotKey,
      title,
      description,
      driveUrl,
      order,
      isDefault: false,
      isActive: true,
    });

    res.status(201).json({ material });
  } catch (err) {
    next(err);
  }
});

router.put('/materials/:id', async (req, res, next) => {
  try {
    const { title, description, driveUrl, order, isActive } = req.body || {};

    if (driveUrl !== undefined && !isValidOptionalGoogleDriveUrl(driveUrl)) {
      return res.status(400).json({
        error: 'Please enter a valid Google Drive link (e.g., https://drive.google.com/... or https://docs.google.com/...). Leave empty to clear.',
      });
    }

    const update = {};
    if (title !== undefined) update.title = String(title).trim();
    if (description !== undefined) update.description = String(description).trim();
    if (driveUrl !== undefined) update.driveUrl = sanitizeUrl(driveUrl);
    if (order !== undefined && Number.isFinite(Number(order))) update.order = Number(order);
    if (isActive !== undefined) update.isActive = Boolean(isActive);

    const material = await Material.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );

    if (!material) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    res.json({ material });
  } catch (err) {
    next(err);
  }
});

router.delete('/materials/:id', async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    if (material.isDefault) {
      // For the 4 core slots (School Book, Day Sheet, Test, Others), clear the Drive link instead of deleting the slot
      material.driveUrl = '';
      await material.save();
      return res.json({
        ok: true,
        clearedOnly: true,
        message: 'Default material slot kept; Google Drive link cleared.',
        material,
      });
    }

    await material.deleteOne();
    res.json({ ok: true, deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
