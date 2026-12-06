import mongoose from 'mongoose';

const passengerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    age: {
      type: Number,
      required: true,
      min: 1,
      max: 125,
    },
    gender: {
      type: String,
      enum: ['M', 'F', 'T'],
      required: true,
    },
    berthPreference: {
      type: String,
      enum: ['NO_PREFERENCE', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS'],
      default: 'NO_PREFERENCE',
    },
    foodPreference: {
      type: String,
      enum: ['NONE', 'VEG', 'NON_VEG', 'NO_FOOD'],
      default: 'NONE',
    },
    nationality: {
      type: String,
      default: 'IN',
      uppercase: true,
      trim: true,
    },
    idType: {
      type: String,
      enum: ['NONE', 'AADHAAR_LAST4', 'PASSPORT', 'PAN', 'VOTER_ID', 'DRIVING_LICENSE'],
      default: 'NONE',
    },
    idNumberEncrypted: {
      type: String,
      default: '',
      select: false,
    },
    idNumberMasked: {
      type: String,
      default: '',
    },
    isSeniorCitizen: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

passengerSchema.index({ userId: 1, fullName: 1 });

passengerSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.idNumberEncrypted;
    delete ret.__v;
    return ret;
  },
});

export const Passenger = mongoose.model('Passenger', passengerSchema);
