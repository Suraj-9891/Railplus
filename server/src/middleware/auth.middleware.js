import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const extractToken = (req) => {
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  const header = req.headers.authorization;
  if (header && /^Bearer\s+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, '').trim();
  }
  return null;
};

const verifyActiveSession = async (userId, sessionId) => {
  if (!sessionId) return true;
  const exists = await Session.exists({
    _id: sessionId,
    userId,
    isRevoked: false,
  });
  return Boolean(exists);
};

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const payload = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new AppError('Account is inactive or not found', 401, 'ACCOUNT_INACTIVE');
  }

  const sessionValid = await verifyActiveSession(user._id, payload.sid);
  if (!sessionValid) {
    throw new AppError('Session has been revoked. Please sign in again.', 401, 'SESSION_REVOKED');
  }

  req.user = user;
  req.sessionId = payload.sid || null;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub);
    if (user && user.isActive && (await verifyActiveSession(user._id, payload.sid))) {
      req.user = user;
      req.sessionId = payload.sid || null;
    }
  } catch {
    // Ignore expired optional tokens on public routes
  }
  next();
});

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }
  if (!roles.includes(req.user.role)) {
    return next(
      new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN')
    );
  }
  return next();
};
