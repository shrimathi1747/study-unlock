import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    siteName: {
      type: String,
      default: 'Study Unlock',
      trim: true,
    },
    tagline: {
      type: String,
      default: 'Complete quick sequential steps to unlock curated exam study materials.',
      trim: true,
    },
    videoTitle: {
      type: String,
      default: 'How to Unlock Your Free Study Materials',
      trim: true,
    },
    videoDescription: {
      type: String,
      default: 'Watch this quick guide to learn how the 3-step unlock gate and category material hubs work.',
      trim: true,
    },
    videoUrl: {
      type: String,
      default: '',
      trim: true,
    },
    videoPosterUrl: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

export const Settings = mongoose.model('Settings', settingsSchema);
