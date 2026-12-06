import crypto from 'crypto';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';

export const correlationIdMiddleware = (req, res, next) => {
  const incoming = req.headers['x-correlation-id'];
  const id = typeof incoming === 'string' && incoming.length <= 64 ? incoming : crypto.randomUUID();
  req.correlationId = id;
  res.setHeader('X-Correlation-Id', id);
  next();
};

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
});

export const sanitizeMiddleware = mongoSanitize({
  replaceWith: '_',
});

const stripUnsafeTags = (val) => {
  if (typeof val === 'string') {
    return val.replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis, '').trim();
  }
  if (Array.isArray(val)) return val.map(stripUnsafeTags);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (!k.startsWith('$')) out[k] = stripUnsafeTags(v);
    }
    return out;
  }
  return val;
};

export const xssSanitizeMiddleware = (req, _res, next) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = stripUnsafeTags(req.body);
  }
  next();
};
