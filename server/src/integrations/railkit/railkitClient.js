import * as railkitSdk from 'railkit';
import { env } from '../../config/env.js';
import { getRedis } from '../../config/redis.js';
import { APILog } from '../../models/APILog.js';
import { AppError } from '../../utils/AppError.js';
import { toRailKitDate } from '../../utils/dateHelpers.js';
import {
  normalizeTrainSearchItem,
  normalizeAvailability,
  normalizeFare,
} from './railkitNormalizer.js';

let configuredKey = null;
let sdkAdapterOverride = null;

export const setRailkitSdkOverride = (mockSdk) => {
  sdkAdapterOverride = mockSdk;
};

const getSdk = () => sdkAdapterOverride || railkitSdk;

export const isRailKitConfigured = () => {
  const key = env.railkitApiKey;
  return Boolean(key && !key.includes('your_railkit_api_key'));
};

const ensureConfigured = () => {
  if (sdkAdapterOverride) return;
  if (!isRailKitConfigured()) {
    throw new AppError(
      'RailKit API key is not configured. Set RAILKIT_API_KEY in environment variables to fetch live Indian Railways data.',
      503,
      'RAILKIT_NOT_CONFIGURED'
    );
  }
  if (configuredKey !== env.railkitApiKey) {
    getSdk().configure(env.railkitApiKey);
    configuredKey = env.railkitApiKey;
  }
};

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => {
        clearTimeout(timer);
        reject(new AppError('RailKit upstream request timed out', 504, 'RAILKIT_TIMEOUT'));
      }, ms);
    }),
  ]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const logApiCall = async (entry) => {
  try {
    await APILog.create({ provider: 'railkit', ...entry });
  } catch {
    // Telemetry logging should never crash user requests
  }
};

const executeWithRetryAndCache = async ({
  endpoint,
  cacheKey = null,
  cacheTtlSeconds = 0,
  correlationId = '',
  fn,
}) => {
  const start = Date.now();
  const redis = getRedis();

  if (cacheKey && cacheTtlSeconds > 0) {
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        await logApiCall({
          endpoint,
          statusCode: 200,
          latencyMs: Date.now() - start,
          cacheHit: true,
          success: true,
          correlationId,
        });
        return { data: parsed, meta: { cacheHit: true, provider: 'railkit' } };
      }
    } catch {
      // Cache read failure falls back to live call
    }
  }

  ensureConfigured();

  let lastErr = null;
  const maxAttempts = 1 + Math.max(0, env.railkitMaxRetries);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await withTimeout(fn(), env.railkitTimeoutMs);
      if (!res || res.success === false) {
        const status = res?.statusCode || 400;
        const msg = res?.error || 'RailKit returned an unsuccessful response';
        const isTransient = status === 429 || status >= 500 || /timeout/i.test(msg);
        if (isTransient && attempt < maxAttempts) {
          await sleep(200 * 2 ** (attempt - 1));
          continue;
        }
        throw new AppError(msg, status >= 400 && status < 600 ? status : 502, 'RAILKIT_ERROR');
      }

      if (cacheKey && cacheTtlSeconds > 0) {
        try {
          await redis.set(cacheKey, JSON.stringify(res.data), 'EX', cacheTtlSeconds);
        } catch {
          // Ignore cache write error
        }
      }

      await logApiCall({
        endpoint,
        statusCode: res.statusCode || 200,
        latencyMs: Date.now() - start,
        cacheHit: false,
        success: true,
        correlationId,
      });

      return { data: res.data, meta: { cacheHit: false, provider: 'railkit' } };
    } catch (err) {
      lastErr = err;
      const status = err.statusCode || 502;
      const retryable = status === 429 || status >= 500 || err.code === 'RAILKIT_TIMEOUT';
      if (retryable && attempt < maxAttempts) {
        await sleep(200 * 2 ** (attempt - 1));
        continue;
      }
      break;
    }
  }

  await logApiCall({
    endpoint,
    statusCode: lastErr?.statusCode || 502,
    latencyMs: Date.now() - start,
    cacheHit: false,
    success: false,
    errorCode: lastErr?.code || 'RAILKIT_FAILURE',
    errorMessage: lastErr?.message || 'Unknown RailKit error',
    correlationId,
  });

  if (lastErr instanceof AppError) throw lastErr;
  throw new AppError(lastErr?.message || 'RailKit service failure', 502, 'RAILKIT_UPSTREAM_ERROR');
};

export const railkitService = {
  getCapabilities() {
    return {
      provider: 'railkit',
      baseUrl: env.railkitBaseUrl,
      configured: isRailKitConfigured(),
      supportedModules: [
        'train_search',
        'station_search',
        'train_schedule',
        'live_train_status',
        'seat_availability',
        'fare_enquiry',
        'pnr_status',
        'tatkal_availability',
      ],
      unsupportedModulesDelegatedToAdapter: [
        { module: 'passenger_details', handler: 'MongoDB encrypted store + IBookingProviderAdapter' },
        { module: 'booking_reservation', handler: 'IBookingProviderAdapter' },
        { module: 'booking_status', handler: 'MongoDB + IBookingProviderAdapter + RailKit checkPNRStatus' },
        { module: 'ticket_details', handler: 'MongoDB + IBookingProviderAdapter + RailKit checkPNRStatus' },
        { module: 'cancellation', handler: 'IBookingProviderAdapter + Razorpay Refunds' },
        { module: 'refund_status', handler: 'IBookingProviderAdapter + Razorpay Refunds' },
      ],
    };
  },

  async searchStationsByName(name, correlationId) {
    const clean = String(name || '').trim();
    if (clean.length < 2) {
      throw new AppError('Station query must be at least 2 characters', 400, 'INVALID_STATION_QUERY');
    }
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'stationsByName',
      cacheKey: `rk:stn:name:${clean.toLowerCase()}`,
      cacheTtlSeconds: 24 * 60 * 60,
      correlationId,
      fn: () => getSdk().stationsByName(clean),
    });
    return { stations: data?.stations || data || [], meta };
  },

  async getStationByCode(code, correlationId) {
    const clean = String(code || '').trim().toUpperCase();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'stationByCode',
      cacheKey: `rk:stn:code:${clean}`,
      cacheTtlSeconds: 24 * 60 * 60,
      correlationId,
      fn: () => getSdk().stationByCode(clean),
    });
    return { station: data, meta };
  },

  async getStationAmenities(code, correlationId) {
    const clean = String(code || '').trim().toUpperCase();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'stationAmenities',
      cacheKey: `rk:stn:amenities:${clean}`,
      cacheTtlSeconds: 24 * 60 * 60,
      correlationId,
      fn: () => getSdk().stationAmenities(clean),
    });
    return { amenities: data, meta };
  },

  async getLiveAtStation(code, hours = 2, correlationId) {
    const clean = String(code || '').trim().toUpperCase();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'liveAtStation',
      cacheKey: `rk:stn:live:${clean}:${hours}`,
      cacheTtlSeconds: 45,
      correlationId,
      fn: () => getSdk().liveAtStation(clean, hours),
    });
    return { liveBoard: data, meta };
  },

  async searchTrainsBetweenStations(fromCode, toCode, date, correlationId) {
    const from = String(fromCode || '').trim().toUpperCase();
    const to = String(toCode || '').trim().toUpperCase();
    const rkDate = date ? toRailKitDate(date) : undefined;
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'searchTrainBetweenStations',
      cacheKey: `rk:search:${from}:${to}:${rkDate || 'any'}`,
      cacheTtlSeconds: 15 * 60,
      correlationId,
      fn: () => getSdk().searchTrainBetweenStations(from, to, rkDate),
    });
    const list = Array.isArray(data) ? data : data?.trains || [];
    return { trains: list.map(normalizeTrainSearchItem), meta };
  },

  async lookupTrains(query, correlationId) {
    const clean = String(query || '').trim();
    const isNumeric = /^\d{2,5}$/.test(clean);
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: isNumeric ? 'trainByNumber' : 'trainsByName',
      cacheKey: `rk:train:lookup:${clean.toLowerCase()}`,
      cacheTtlSeconds: 12 * 60 * 60,
      correlationId,
      fn: () => (isNumeric ? getSdk().trainByNumber(clean) : getSdk().trainsByName(clean)),
    });
    return { trains: data?.trains || [], meta };
  },

  async getTrainInfo(trainNumber, correlationId) {
    const clean = String(trainNumber || '').trim();
    if (!/^\d{5}$/.test(clean)) {
      throw new AppError('Train number must be exactly 5 digits', 400, 'INVALID_TRAIN_NUMBER');
    }
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'getTrainInfo',
      cacheKey: `rk:train:info:${clean}`,
      cacheTtlSeconds: 12 * 60 * 60,
      correlationId,
      fn: () => getSdk().getTrainInfo(clean),
    });
    return { trainDetails: data, meta };
  },

  async getTrainDelays(trainNumber, correlationId) {
    const clean = String(trainNumber || '').trim();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'getTrainDelays',
      cacheKey: `rk:train:delays:${clean}`,
      cacheTtlSeconds: 6 * 60 * 60,
      correlationId,
      fn: () => getSdk().getTrainDelays(clean),
    });
    return { delays: data, meta };
  },

  async trackTrainLive(trainNumber, date, version = 'v1', correlationId) {
    const clean = String(trainNumber || '').trim();
    const rkDate = toRailKitDate(date);
    const fn =
      version === 'v2'
        ? () => getSdk().trackTrainV2(clean, rkDate)
        : () => getSdk().trackTrain(clean, rkDate);
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: version === 'v2' ? 'trackTrainV2' : 'trackTrain',
      cacheKey: `rk:track:${version}:${clean}:${rkDate}`,
      cacheTtlSeconds: 30,
      correlationId,
      fn,
    });
    return { tracking: data, meta };
  },

  async getSeatAvailability({ trainNo, fromCode, toCode, date, coach, quota }, correlationId) {
    const rkDate = toRailKitDate(date);
    const c = String(coach).toUpperCase();
    const q = String(quota).toUpperCase();
    const from = String(fromCode).toUpperCase();
    const to = String(toCode).toUpperCase();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'getAvailability',
      cacheKey: `rk:avail:${trainNo}:${from}:${to}:${rkDate}:${c}:${q}`,
      cacheTtlSeconds: 45,
      correlationId,
      fn: () => getSdk().getAvailability(trainNo, from, to, rkDate, c, q),
    });
    return { ...normalizeAvailability(data), meta };
  },

  async getFareEnquiry({ trainNo, fromCode, toCode, date, travelClass, quota }, correlationId) {
    const rkDate = toRailKitDate(date);
    const c = String(travelClass).toUpperCase();
    const q = String(quota).toUpperCase();
    const from = String(fromCode).toUpperCase();
    const to = String(toCode).toUpperCase();
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'fareLookup',
      cacheKey: `rk:fare:${trainNo}:${from}:${to}:${rkDate}:${c}:${q}`,
      cacheTtlSeconds: 60 * 60,
      correlationId,
      fn: () => getSdk().fareLookup(trainNo, from, to, rkDate, c, q),
    });
    return { fare: normalizeFare(data), meta };
  },

  async checkPnrStatus(pnr, correlationId) {
    const clean = String(pnr || '').replace(/\D/g, '');
    if (clean.length !== 10) {
      throw new AppError('PNR number must be exactly 10 digits', 400, 'INVALID_PNR');
    }
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'checkPNRStatus',
      cacheKey: `rk:pnr:${clean}`,
      cacheTtlSeconds: 60,
      correlationId,
      fn: () => getSdk().checkPNRStatus(clean),
    });
    return { pnrStatus: data, meta };
  },

  async getCancelledTrains(correlationId) {
    const { data, meta } = await executeWithRetryAndCache({
      endpoint: 'cancelList',
      cacheKey: 'rk:cancelled',
      cacheTtlSeconds: 5 * 60,
      correlationId,
      fn: () => getSdk().cancelList(),
    });
    return { cancelled: data, meta };
  },
};
