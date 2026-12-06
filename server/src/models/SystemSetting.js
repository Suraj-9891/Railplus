import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    platformServiceFeeFlat: {
      type: Number,
      default: 40,
      min: 0,
    },
    platformServiceFeePercent: {
      type: Number,
      default: 1.5,
      min: 0,
      max: 25,
    },
    platformFeeGstPercent: {
      type: Number,
      default: 18,
      min: 0,
      max: 28,
    },
    tatkalAcOpenTimeIST: {
      type: String,
      default: '10:00',
    },
    tatkalNonAcOpenTimeIST: {
      type: String,
      default: '11:00',
    },
    maxTatkalPassengers: {
      type: Number,
      default: 4,
      min: 1,
      max: 6,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    bannerAnnouncement: {
      type: String,
      default: '',
    },
    allowNewRegistrations: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

systemSettingSchema.statics.getGlobal = async function getGlobal() {
  return this.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
