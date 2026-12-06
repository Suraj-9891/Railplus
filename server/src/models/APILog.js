import mongoose from 'mongoose';

const apiLogSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ['railkit', 'razorpay', 'booking_provider'],
      required: true,
      index: true,
    },
    endpoint: {
      type: String,
      required: true,
      index: true,
    },
    method: {
      type: String,
      default: 'GET',
    },
    statusCode: {
      type: Number,
      default: 200,
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    cacheHit: {
      type: Boolean,
      default: false,
      index: true,
    },
    success: {
      type: Boolean,
      required: true,
      index: true,
    },
    errorCode: {
      type: String,
      default: '',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    correlationId: {
      type: String,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expireAfterSeconds: 30 * 24 * 60 * 60 },
    },
  },
  { versionKey: false }
);

apiLogSchema.index({ provider: 1, createdAt: -1 });

export const APILog = mongoose.model('APILog', apiLogSchema);
