import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';
import { Session } from '../models/Session.js';
import { AppError } from '../utils/AppError.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body, req);
  res.status(201).json({
    success: true,
    message: 'Registration successful. Please verify the OTP sent to your email.',
    data: result,
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.verifyEmailOtp(req.body, req);
  authService.setAuthCookies(res, accessToken, refreshToken);
  res.status(200).json({
    success: true,
    message: 'Email verified successfully.',
    data: { user },
  });
});

export const resendOtp = asyncHandler(async (req, res) => {
  const result = await authService.resendOtp(req.body);
  res.status(200).json({
    success: true,
    message: 'If the account exists, an OTP has been sent.',
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginUser(req.body, req);
  authService.setAuthCookies(res, accessToken, refreshToken);
  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: { user },
  });
});

export const googleLogin = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginWithGoogle(req.body, req);
  authService.setAuthCookies(res, accessToken, refreshToken);
  res.status(200).json({
    success: true,
    message: 'Google sign-in successful.',
    data: { user },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const raw = req.cookies?.refreshToken;
  const { user, accessToken, refreshToken } = await authService.refreshSessionTokens(raw, req);
  authService.setAuthCookies(res, accessToken, refreshToken);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutCurrentSession(req.sessionId, req.user?._id, req);
  authService.clearAuthCookies(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user, currentSessionId: req.sessionId },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body);
  res.status(200).json({
    success: true,
    message: 'If an account matches that email, a reset OTP has been dispatched.',
    data,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPasswordWithOtp(req.body, req);
  authService.clearAuthCookies(res);
  res.status(200).json({
    success: true,
    message: 'Password reset successful. Please sign in with your new password.',
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user._id, req.body, req, req.sessionId);
  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
  });
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({ userId: req.user._id, isRevoked: false })
    .sort({ lastUsedAt: -1 })
    .select('-refreshTokenHash');
  res.status(200).json({
    success: true,
    data: {
      sessions: sessions.map((s) => ({
        ...s.toObject(),
        isCurrent: String(s._id) === String(req.sessionId),
      })),
    },
  });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const session = await Session.findOneAndUpdate(
    { _id: req.params.sessionId, userId: req.user._id },
    { isRevoked: true },
    { new: true }
  );
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (String(session._id) === String(req.sessionId)) {
    authService.clearAuthCookies(res);
  }
  res.status(200).json({
    success: true,
    message: 'Device session revoked.',
  });
});

export const revokeAllSessions = asyncHandler(async (req, res) => {
  await Session.updateMany({ userId: req.user._id, isRevoked: false }, { isRevoked: true });
  authService.clearAuthCookies(res);
  res.status(200).json({
    success: true,
    message: 'All active device sessions have been signed out.',
  });
});
