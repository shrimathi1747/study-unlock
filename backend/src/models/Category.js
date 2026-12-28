import mongoose from 'mongoose';

const categoryTaskSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      enum: ['like', 'comment'],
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
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    subtitle: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    icon: {
      type: String,
      default: 'shield',
      trim: true,
    },
    order: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tasks: {
      type: [categoryTaskSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
