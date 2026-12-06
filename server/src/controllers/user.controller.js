import { User } from '../models/User.js';
import { Passenger } from '../models/Passenger.js';
import { SavedRoute } from '../models/SavedRoute.js';
import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { getCloudinary } from '../config/cloudinary.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { encryptPII, maskIdNumber } from '../utils/crypto.js';
import { recordAudit } from '../services/audit.service.js';

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, preferences } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (preferences) {
    user.preferences = { ...user.preferences.toObject(), ...preferences };
  }
  await user.save();

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'PROFILE_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    req,
  });

  res.status(200).json({ success: true, data: { user } });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Image file is required', 400, 'FILE_REQUIRED');
  }
  const { cloudinary, isConfigured } = getCloudinary();
  if (!isConfigured) {
    throw new AppError(
      'Cloudinary image upload is not configured in environment variables',
      503,
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  const uploaded = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'railpulse/avatars', resource_type: 'image', width: 256, height: 256, crop: 'fill' },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(req.file.buffer);
  });

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { avatarUrl: uploaded.secure_url },
    { new: true }
  );

  res.status(200).json({ success: true, data: { user, avatarUrl: uploaded.secure_url } });
});

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [totalBookings, upcomingBookings, completedBookings, cancelledBookings, recentTransactions, recentBookings] =
    await Promise.all([
      Booking.countDocuments({ userId }),
      Booking.countDocuments({
        userId,
        status: { $in: ['CONFIRMED', 'RAC', 'WAITLISTED', 'PARTIALLY_CONFIRMED', 'BOOKING_IN_PROGRESS'] },
      }),
      Booking.countDocuments({ userId, status: 'CONFIRMED' }),
      Booking.countDocuments({ userId, status: { $in: ['CANCELLED', 'REFUNDED'] } }),
      Payment.find({ userId }).sort({ createdAt: -1 }).limit(5).populate('bookingId', 'bookingReference trainNumber trainName'),
      Booking.find({ userId }).sort({ createdAt: -1 }).limit(5),
    ]);

  res.status(200).json({
    success: true,
    data: {
      stats: {
        totalBookings,
        upcomingJourneys: upcomingBookings,
        completedJourneys: completedBookings,
        cancelledBookings,
      },
      recentTransactions,
      recentBookings,
    },
  });
});

// --- Saved Passengers ---
export const listPassengers = asyncHandler(async (req, res) => {
  const passengers = await Passenger.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: { passengers } });
});

export const createPassenger = asyncHandler(async (req, res) => {
  const { idNumber, idType, age, ...rest } = req.body;
  const idNumberEncrypted = idNumber ? encryptPII(idNumber) : '';
  const idNumberMasked = idNumber ? maskIdNumber(idNumber) : '';
  const passenger = await Passenger.create({
    ...rest,
    age,
    idType,
    idNumberEncrypted,
    idNumberMasked,
    isSeniorCitizen: age >= 60,
    userId: req.user._id,
  });
  res.status(201).json({ success: true, data: { passenger } });
});

export const updatePassenger = asyncHandler(async (req, res) => {
  const passenger = await Passenger.findOne({ _id: req.params.id, userId: req.user._id });
  if (!passenger) throw new AppError('Saved passenger not found', 404, 'PASSENGER_NOT_FOUND');

  const { idNumber, age, ...rest } = req.body;
  Object.assign(passenger, rest);
  if (age !== undefined) {
    passenger.age = age;
    passenger.isSeniorCitizen = age >= 60;
  }
  if (idNumber !== undefined) {
    passenger.idNumberEncrypted = idNumber ? encryptPII(idNumber) : '';
    passenger.idNumberMasked = idNumber ? maskIdNumber(idNumber) : '';
  }
  await passenger.save();
  res.status(200).json({ success: true, data: { passenger } });
});

export const deletePassenger = asyncHandler(async (req, res) => {
  const deleted = await Passenger.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!deleted) throw new AppError('Saved passenger not found', 404, 'PASSENGER_NOT_FOUND');
  res.status(200).json({ success: true, message: 'Passenger removed' });
});

// --- Saved Routes & Recent Searches ---
export const listSavedRoutes = asyncHandler(async (req, res) => {
  const routes = await SavedRoute.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: { routes } });
});

export const createSavedRoute = asyncHandler(async (req, res) => {
  const route = await SavedRoute.findOneAndUpdate(
    {
      userId: req.user._id,
      'fromStation.code': req.body.fromStation.code,
      'toStation.code': req.body.toStation.code,
    },
    { ...req.body, userId: req.user._id },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(201).json({ success: true, data: { route } });
});

export const deleteSavedRoute = asyncHandler(async (req, res) => {
  const deleted = await SavedRoute.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!deleted) throw new AppError('Saved route not found', 404, 'ROUTE_NOT_FOUND');
  res.status(200).json({ success: true, message: 'Saved route deleted' });
});

export const getRecentSearches = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('recentSearches');
  res.status(200).json({ success: true, data: { searches: user?.recentSearches || [] } });
});
