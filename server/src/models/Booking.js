import mongoose from 'mongoose';

const bookingPassengerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 1, max: 125 },
    gender: { type: String, enum: ['M', 'F', 'T'], required: true },
    berthPreference: { type: String, default: 'NO_PREFERENCE' },
    foodPreference: { type: String, default: 'NONE' },
    idType: { type: String, default: 'NONE' },
    idNumberEncrypted: { type: String, default: '', select: false },
    idNumberMasked: { type: String, default: '' },
    bookingStatus: { type: String, default: 'PENDING' },
    currentStatus: { type: String, default: 'PENDING' },
    coach: { type: String, default: '' },
    berthNo: { type: String, default: '' },
    berthCode: { type: String, default: '' },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    trainNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    trainName: {
      type: String,
      required: true,
      trim: true,
    },
    fromStation: {
      code: { type: String, required: true, uppercase: true, trim: true },
      name: { type: String, required: true, trim: true },
    },
    toStation: {
      code: { type: String, required: true, uppercase: true, trim: true },
      name: { type: String, required: true, trim: true },
    },
    boardingStation: {
      code: { type: String, uppercase: true, trim: true },
      name: { type: String, trim: true },
    },
    journeyDate: {
      type: String,
      required: true,
      index: true,
    },
    departureTime: { type: String, default: '' },
    arrivalTime: { type: String, default: '' },
    travelDuration: { type: String, default: '' },
    travelClass: {
      type: String,
      required: true,
      uppercase: true,
    },
    quota: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    passengers: {
      type: [bookingPassengerSchema],
      validate: [(v) => v.length >= 1 && v.length <= 6, 'Between 1 and 6 passengers required'],
    },
    contactDetails: {
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, trim: true },
    },
    fareBreakdown: {
      perPassengerTicketFare: { type: Number, required: true, min: 0 },
      baseFare: { type: Number, default: 0 },
      reservationCharge: { type: Number, default: 0 },
      superfastCharge: { type: Number, default: 0 },
      cateringCharge: { type: Number, default: 0 },
      dynamicFare: { type: Number, default: 0 },
      tatkalCharge: { type: Number, default: 0 },
      ticketGst: { type: Number, default: 0 },
      totalTicketFare: { type: Number, required: true, min: 0 },
      platformServiceFee: { type: Number, required: true, min: 0 },
      platformFeeGst: { type: Number, required: true, min: 0 },
      totalPayable: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    availabilitySnapshot: {
      statusText: { type: String, default: '' },
      checkedAt: { type: Date, default: Date.now },
    },
    tatkalWindow: {
      isTatkal: { type: Boolean, default: false },
      windowStatus: { type: String, default: 'NOT_APPLICABLE' },
      checkedAt: { type: Date, default: null },
    },
    providerMode: {
      type: String,
      enum: ['authorized_partner', 'sandbox'],
      required: true,
    },
    providerReferenceId: {
      type: String,
      default: '',
      index: true,
    },
    pnr: {
      type: String,
      default: '',
      index: true,
    },
    chartStatus: {
      type: String,
      default: 'Chart Not Prepared',
    },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'AWAITING_PAYMENT',
        'PAYMENT_VERIFIED',
        'BOOKING_IN_PROGRESS',
        'CONFIRMED',
        'RAC',
        'WAITLISTED',
        'PARTIALLY_CONFIRMED',
        'CANCELLED',
        'FAILED',
        'REFUND_INITIATED',
        'REFUNDED',
      ],
      default: 'AWAITING_PAYMENT',
      index: true,
    },
    statusHistory: [
      {
        status: String,
        note: String,
        source: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    failureReason: {
      type: String,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ status: 1, createdAt: -1 });

bookingSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    if (Array.isArray(ret.passengers)) {
      ret.passengers = ret.passengers.map((p) => {
        if (p && typeof p === 'object') {
          const copy = { ...p };
          delete copy.idNumberEncrypted;
          return copy;
        }
        return p;
      });
    }
    return ret;
  },
});

export const Booking = mongoose.model('Booking', bookingSchema);
