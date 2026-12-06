import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    refundReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: true,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    razorpayRefundId: {
      type: String,
      sparse: true,
      index: true,
    },
    providerRefundRef: {
      type: String,
      default: '',
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    cancellationChargePaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['INITIATED', 'PROCESSING', 'PROCESSED', 'FAILED'],
      default: 'INITIATED',
      index: true,
    },
    initiatedBy: {
      type: String,
      enum: ['USER', 'SYSTEM_AUTO', 'ADMIN', 'PROVIDER'],
      default: 'SYSTEM_AUTO',
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

refundSchema.index({ userId: 1, createdAt: -1 });

export const Refund = mongoose.model('Refund', refundSchema);
