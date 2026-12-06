import mongoose from 'mongoose';

const savedRouteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    fromStation: {
      code: { type: String, required: true, uppercase: true, trim: true },
      name: { type: String, required: true, trim: true },
    },
    toStation: {
      code: { type: String, required: true, uppercase: true, trim: true },
      name: { type: String, required: true, trim: true },
    },
    preferredClass: {
      type: String,
      uppercase: true,
      default: '3A',
    },
    preferredQuota: {
      type: String,
      uppercase: true,
      default: 'TQ',
    },
  },
  { timestamps: true }
);

savedRouteSchema.index(
  { userId: 1, 'fromStation.code': 1, 'toStation.code': 1 },
  { unique: true }
);

export const SavedRoute = mongoose.model('SavedRoute', savedRouteSchema);
