import winston from 'winston';
import { env } from './env.js';

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, correlationId, ...meta }) => {
  const cid = correlationId ? ` [${correlationId}]` : '';
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} ${level}${cid}: ${message}${extra}`;
});

export const logger = winston.createLogger({
  level: env.isProd ? 'info' : env.isTest ? 'error' : 'debug',
  format: combine(timestamp(), errors({ stack: true }), json()),
  defaultMeta: { service: 'railpulse-api' },
  transports: [
    new winston.transports.Console({
      format: env.isProd
        ? combine(timestamp(), json())
        : combine(colorize(), timestamp({ format: 'HH:mm:ss' }), consoleFormat),
    }),
  ],
});
