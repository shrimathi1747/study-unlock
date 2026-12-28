import mongoose from 'mongoose';

const visitorSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    firstVisitAt: {
      type: Date,
      default: Date.now,
    },
    lastVisitAt: {
      type: Date,
      default: Date.now,
    },
    visitCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    userAgent: {
      type: String,
      default: '',
      maxlength: 500,
    },
  },
  { timestamps: true }
);

export const Visitor = mongoose.model('Visitor', visitorSchema);
