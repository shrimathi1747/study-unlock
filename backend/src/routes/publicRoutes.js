import express from 'express';
import { Settings } from '../models/Settings.js';

const router = express.Router();

router.get('/config', async (req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'global' }).lean();
    if (!settings) {
      settings = {
        siteName: 'Study Unlock',
        tagline: 'Complete quick sequential steps to unlock curated exam study materials.',
        videoTitle: 'How to Unlock Your Free Study Materials',
        videoDescription: 'Watch this quick guide to learn how the 3-step unlock gate and category material hubs work.',
        videoUrl: '',
        videoPosterUrl: '',
      };
    }

    res.json({
      siteName: settings.siteName,
      tagline: settings.tagline,
      videoTitle: settings.videoTitle,
      videoDescription: settings.videoDescription,
      videoUrl: settings.videoUrl || '',
      videoPosterUrl: settings.videoPosterUrl || '',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
