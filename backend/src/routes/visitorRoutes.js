import express from 'express';
import { Visitor } from '../models/Visitor.js';

const router = express.Router();

// Register or update the current unique visitor
router.post('/visit', async (req, res, next) => {
  try {
    const visitorId = req.visitorId;
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 500);
    const now = new Date();

    const existing = await Visitor.findOne({ visitorId });
    let isNewVisitor = false;

    if (!existing) {
      await Visitor.create({
        visitorId,
        firstVisitAt: now,
        lastVisitAt: now,
        visitCount: 1,
        userAgent,
      });
      isNewVisitor = true;
    } else {
      const msSinceLast = now.getTime() - new Date(existing.lastVisitAt).getTime();
      existing.lastVisitAt = now;
      existing.userAgent = userAgent;
      // Avoid double counting rapid React StrictMode / refresh hits within 30s
      if (msSinceLast > 30 * 1000) {
        existing.visitCount += 1;
      }
      await existing.save();
    }

    const [uniqueVisitors, aggregate] = await Promise.all([
      Visitor.countDocuments(),
      Visitor.aggregate([
        { $group: { _id: null, totalVisits: { $sum: '$visitCount' } } },
      ]),
    ]);

    res.json({
      uniqueVisitors,
      totalVisits: aggregate[0]?.totalVisits || uniqueVisitors,
      isNewVisitor,
    });
  } catch (err) {
    next(err);
  }
});

// Get current live visitor count
router.get('/count', async (req, res, next) => {
  try {
    const [uniqueVisitors, aggregate] = await Promise.all([
      Visitor.countDocuments(),
      Visitor.aggregate([
        { $group: { _id: null, totalVisits: { $sum: '$visitCount' } } },
      ]),
    ]);

    res.json({
      uniqueVisitors,
      totalVisits: aggregate[0]?.totalVisits || uniqueVisitors,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
