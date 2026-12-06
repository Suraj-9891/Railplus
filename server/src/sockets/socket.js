import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import cookie from 'cookie';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';

let ioInstance = null;

export const initSocketIO = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const rawCookies = socket.handshake.headers?.cookie || '';
      const parsed = cookie.parse(rawCookies);
      const authHeader = socket.handshake.headers?.authorization;
      const bearerToken =
        authHeader && /^Bearer\s+/i.test(authHeader)
          ? authHeader.replace(/^Bearer\s+/i, '').trim()
          : '';
      const token = parsed.accessToken || socket.handshake.auth?.token || bearerToken;
      if (!token) {
        return next(new Error('Unauthorized socket connection'));
      }
      const payload = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(payload.sub).select('role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Account is inactive or not found'));
      }
      if (payload.sid) {
        const sessionActive = await Session.exists({
          _id: payload.sid,
          userId: user._id,
          isRevoked: false,
        });
        if (!sessionActive) {
          return next(new Error('Session has been revoked'));
        }
      }

      socket.userId = String(user._id);
      socket.userRole = user.role;
      return next();
    } catch {
      return next(new Error('Invalid socket auth token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    if (socket.userRole === 'admin' || socket.userRole === 'support_agent') {
      socket.join('staff:alerts');
    }
    logger.debug('Socket connected', { userId: socket.userId });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { userId: socket.userId });
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

export const emitToStaff = (event, payload) => {
  if (!ioInstance) return;
  ioInstance.to('staff:alerts').emit(event, payload);
};
