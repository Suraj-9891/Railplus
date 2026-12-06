import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getRedis } from '../config/redis.js';
import { verifyFirebaseIdToken } from '../config/firebase.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { AppError } from '../utils/AppError.js';
import { generateOtp, sha256 } from '../utils/crypto.js';
import { sendOtpEmail } from './email.service.js';
import { recordAudit } from './audit.service.js';

const OTP_TTL_SECONDS = 600;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const getCookieOptions = (maxAgeMs) => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  maxAge: maxAgeMs,
  path: '/',
});

export const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie('accessToken', accessToken, getCookieOptions(15 * 60 * 1000));
  res.cookie('refreshToken', refreshToken, getCookieOptions(7 * 24 * 60 * 60 * 1000));
};

export const clearAuthCookies = (res) => {
  const clearOptions = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };
  res.clearCookie('accessToken', clearOptions);
  res.clearCookie('refreshToken', clearOptions);
};

const signTokens = (user, sessionId) => {
  const accessToken = jwt.sign(
    { sub: String(user._id), role: user.role, sid: String(sessionId) },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
  const refreshToken = jwt.sign(
    { sub: String(user._id), sid: String(sessionId), type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
  return { accessToken, refreshToken };
};

const createSessionAndTokens = async (user, req) => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const ua = req?.headers?.['user-agent'] || 'Unknown Device';
  const session = new Session({
    userId: user._id,
    refreshTokenHash: 'pending',
    deviceName: ua.slice(0, 120),
    ipAddress: req?.ip || '',
    userAgent: ua,
    expiresAt,
  });
  const { accessToken, refreshToken } = signTokens(user, session._id);
  session.refreshTokenHash = sha256(refreshToken);
  await session.save();
  return { session, accessToken, refreshToken };
};

const storeOtp = async (email, purpose, otp) => {
  const redis = getRedis();
  const key = `otp:${purpose}:${email}`;
  await redis.set(key, JSON.stringify({ hash: sha256(otp), attempts: 0 }), 'EX', OTP_TTL_SECONDS);
};

const verifyStoredOtp = async (email, purpose, otp) => {
  const redis = getRedis();
  const key = `otp:${purpose}:${email}`;
  const raw = await redis.get(key);
  if (!raw) {
    throw new AppError('Verification code expired or not found', 400, 'OTP_EXPIRED');
  }
  const parsed = JSON.parse(raw);
  if (parsed.attempts >= 5) {
    await redis.del(key);
    throw new AppError('Too many invalid OTP attempts. Request a new code.', 429, 'OTP_LOCKED');
  }
  if (parsed.hash !== sha256(otp)) {
    parsed.attempts += 1;
    await redis.set(key, JSON.stringify(parsed), 'EX', OTP_TTL_SECONDS);
    throw new AppError('Invalid verification code', 400, 'INVALID_OTP');
  }
  await redis.del(key);
  return true;
};

export const registerUser = async ({ name, email, phone, password }, req) => {
  const settings = await SystemSetting.getGlobal();
  if (!settings.allowNewRegistrations) {
    throw new AppError('New registrations are temporarily disabled', 403, 'REGISTRATIONS_DISABLED');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name,
    email,
    phone: phone || '',
    passwordHash,
    role: 'customer',
    isEmailVerified: false,
    authProvider: 'local',
  });

  const otp = generateOtp(6);
  await storeOtp(email, 'verify', otp);
  await sendOtpEmail({ to: email, name, otp, purpose: 'verification' });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    resourceType: 'User',
    resourceId: user._id,
    req,
  });

  return {
    user,
    requiresEmailVerification: true,
    ...(env.isTest ? { devOtp: otp } : {}),
  };
};

export const verifyEmailOtp = async ({ email, otp }, req) => {
  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
  }

  await verifyStoredOtp(email, 'verify', otp);
  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  const { session, accessToken, refreshToken } = await createSessionAndTokens(user, req);

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'EMAIL_VERIFIED',
    resourceType: 'User',
    resourceId: user._id,
    req,
  });

  return { user, sessionId: session._id, accessToken, refreshToken };
};

export const resendOtp = async ({ email, purpose }) => {
  const user = await User.findOne({ email });
  if (!user) {
    return { sent: true };
  }
  const otp = generateOtp(6);
  await storeOtp(email, purpose, otp);
  await sendOtpEmail({
    to: email,
    name: user.name,
    otp,
    purpose: purpose === 'reset' ? 'reset' : 'verification',
  });
  return { sent: true, ...(env.isTest ? { devOtp: otp } : {}) };
};

export const loginUser = async ({ email, password }, req) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw new AppError('Your account has been suspended. Contact support.', 403, 'ACCOUNT_SUSPENDED');
  }
  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new AppError(
      'Account temporarily locked due to failed login attempts. Try again later.',
      423,
      'ACCOUNT_LOCKED'
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
    }
    await user.save();
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isEmailVerified) {
    const otp = generateOtp(6);
    await storeOtp(email, 'verify', otp);
    await sendOtpEmail({ to: email, name: user.name, otp, purpose: 'verification' });
    throw new AppError(
      'Please verify your email address. A fresh verification OTP has been sent.',
      403,
      'EMAIL_NOT_VERIFIED',
      env.isTest ? { devOtp: otp } : null
    );
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const { session, accessToken, refreshToken } = await createSessionAndTokens(user, req);
  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    resourceType: 'Session',
    resourceId: session._id,
    req,
  });

  const cleanUser = await User.findById(user._id);
  return { user: cleanUser, sessionId: session._id, accessToken, refreshToken };
};

export const loginWithGoogle = async ({ idToken }, req) => {
  const decoded = await verifyFirebaseIdToken(idToken);
  if (!decoded?.email || decoded.email_verified === false) {
    throw new AppError(
      'Google account must supply a verified email address',
      400,
      'INVALID_GOOGLE_TOKEN'
    );
  }

  const email = decoded.email.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: decoded.name || email.split('@')[0],
      email,
      authProvider: 'google',
      firebaseUid: decoded.uid,
      avatarUrl: decoded.picture || '',
      isEmailVerified: true,
      role: 'customer',
      lastLoginAt: new Date(),
    });
  } else {
    if (user.role !== 'customer') {
      throw new AppError(
        'Google Sign-In is restricted to customer accounts. Staff and admins must sign in via the Admin Portal.',
        403,
        'GOOGLE_LOGIN_CUSTOMER_ONLY'
      );
    }
    if (!user.isActive) {
      throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }
    user.firebaseUid = user.firebaseUid || decoded.uid;
    if (!user.avatarUrl && decoded.picture) {
      user.avatarUrl = decoded.picture;
    }
    user.isEmailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
  }

  const { session, accessToken, refreshToken } = await createSessionAndTokens(user, req);
  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_GOOGLE_LOGIN',
    resourceType: 'Session',
    resourceId: session._id,
    req,
  });
  return { user, sessionId: session._id, accessToken, refreshToken };
};

export const refreshSessionTokens = async (rawRefreshToken, req) => {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing', 401, 'NO_REFRESH_TOKEN');
  }
  const payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret);
  const session = await Session.findById(payload.sid);
  if (!session || session.isRevoked || session.refreshTokenHash !== sha256(rawRefreshToken)) {
    if (session) {
      session.isRevoked = true;
      await session.save();
    }
    throw new AppError('Session has been revoked or expired', 401, 'SESSION_REVOKED');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new AppError('Account inactive', 401, 'ACCOUNT_INACTIVE');
  }

  const { accessToken, refreshToken } = signTokens(user, session._id);
  session.refreshTokenHash = sha256(refreshToken);
  session.lastUsedAt = new Date();
  session.ipAddress = req?.ip || session.ipAddress;
  await session.save();

  return { user, accessToken, refreshToken };
};

export const logoutCurrentSession = async (sessionId, userId, req) => {
  if (sessionId) {
    await Session.findOneAndUpdate({ _id: sessionId, userId }, { isRevoked: true });
  }
  await recordAudit({
    actorId: userId,
    action: 'USER_LOGOUT',
    resourceType: 'Session',
    resourceId: sessionId || '',
    req,
  });
};

export const forgotPassword = async ({ email }) => {
  const user = await User.findOne({ email });
  if (!user) {
    return { sent: true };
  }
  const otp = generateOtp(6);
  await storeOtp(email, 'reset', otp);
  await sendOtpEmail({ to: email, name: user.name, otp, purpose: 'reset' });
  return { sent: true, ...(env.isTest ? { devOtp: otp } : {}) };
};

export const resetPasswordWithOtp = async ({ email, otp, newPassword }, req) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
  }
  await verifyStoredOtp(email, 'reset', otp);
  user.passwordHash = await User.hashPassword(newPassword);
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  // Revoke all existing sessions after password reset
  await Session.updateMany({ userId: user._id, isRevoked: false }, { isRevoked: true });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    resourceType: 'User',
    resourceId: user._id,
    req,
  });

  return { reset: true };
};

export const changePassword = async (userId, { currentPassword, newPassword }, req, currentSessionId = null) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  if (!user.passwordHash) {
    throw new AppError('Password login is not enabled for this social account', 400, 'NO_LOCAL_PASSWORD');
  }

  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  const revokeFilter = currentSessionId
    ? { userId: user._id, _id: { $ne: currentSessionId }, isRevoked: false }
    : { userId: user._id, isRevoked: false };
  await Session.updateMany(revokeFilter, { isRevoked: true });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: user._id,
    req,
  });

  return { updated: true };
};
