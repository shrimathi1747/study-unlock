import mongoose from 'mongoose';

const taskStateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    unlockAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const categoryProgressSchema = new mongoose.Schema(
  {
    like: {
      type: taskStateSchema,
      default: () => ({}),
    },
    comment: {
      type: taskStateSchema,
      default: () => ({}),
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const userProgressSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    mainTasks: {
      instagram: {
        type: taskStateSchema,
        default: () => ({}),
      },
      youtube: {
        type: taskStateSchema,
        default: () => ({}),
      },
      telegram: {
        type: taskStateSchema,
        default: () => ({}),
      },
    },
    mainGateCompletedAt: {
      type: Date,
      default: null,
    },
    categoryProgress: {
      type: Map,
      of: categoryProgressSchema,
      default: () => new Map(),
    },
  },
  { timestamps: true }
);

userProgressSchema.methods.isMainGateCompleted = function () {
  return (
    this.mainTasks.instagram?.status === 'completed' &&
    this.mainTasks.youtube?.status === 'completed' &&
    this.mainTasks.telegram?.status === 'completed'
  );
};

userProgressSchema.methods.isCategoryUnlocked = function (slug) {
  if (!this.isMainGateCompleted()) return false;
  const cat = this.categoryProgress?.get(slug);
  return cat?.like?.status === 'completed' && cat?.comment?.status === 'completed';
};

export const UserProgress = mongoose.model('UserProgress', userProgressSchema);
