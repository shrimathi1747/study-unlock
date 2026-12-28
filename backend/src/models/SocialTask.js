import mongoose from 'mongoose';

const socialTaskSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: ['instagram', 'youtube', 'telegram'],
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    buttonLabel: {
      type: String,
      default: 'OPEN LINK',
      trim: true,
    },
    url: {
      type: String,
      default: '',
      trim: true,
    },
    waitSeconds: {
      type: Number,
      default: 15,
      min: 5,
      max: 120,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const SocialTask = mongoose.model('SocialTask', socialTaskSchema);
