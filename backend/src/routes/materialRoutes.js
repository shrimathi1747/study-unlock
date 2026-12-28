import express from 'express';
import { Category } from '../models/Category.js';
import { Material } from '../models/Material.js';
import { UserProgress } from '../models/UserProgress.js';

const router = express.Router();

// Get unlocked Google Drive materials for a specific category
router.get('/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();

    const category = await Category.findOne({ slug, isActive: true }).lean();
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    let progressDoc = await UserProgress.findOne({ visitorId: req.visitorId });
    if (!progressDoc) {
      progressDoc = await UserProgress.create({ visitorId: req.visitorId });
    }

    if (!progressDoc.isMainGateCompleted()) {
      return res.status(403).json({
        error: 'Complete the 3 main Home Page steps first.',
        code: 'MAIN_GATE_LOCKED',
      });
    }

    if (!progressDoc.isCategoryUnlocked(slug)) {
      return res.status(403).json({
        error: `Complete both LIKE and COMMENT tasks for ${category.name} to access materials.`,
        code: 'CATEGORY_LOCKED',
      });
    }

    const materials = await Material.find({ categorySlug: slug, isActive: true })
      .sort({ order: 1, createdAt: 1 })
      .lean();

    res.json({
      category: {
        slug: category.slug,
        name: category.name,
        subtitle: category.subtitle,
        description: category.description,
        icon: category.icon,
      },
      materials: materials.map((m) => ({
        id: m._id,
        slotKey: m.slotKey,
        title: m.title,
        description: m.description,
        driveUrl: m.driveUrl || '',
        configured: Boolean(m.driveUrl && m.driveUrl.trim()),
        order: m.order,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
