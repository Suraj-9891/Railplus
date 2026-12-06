import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../config/logger.js';

export const recordAudit = async ({
  actorId = null,
  actorRole = 'system',
  action,
  resourceType,
  resourceId = '',
  req = null,
  details = {},
}) => {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      ipAddress: req?.ip || '',
      userAgent: req?.headers?.['user-agent'] || '',
      details,
    });
  } catch (err) {
    logger.warn('Failed to persist audit log', { action, error: err.message });
  }
};
