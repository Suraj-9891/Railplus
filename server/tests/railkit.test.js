import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setRailkitSdkOverride } from '../src/integrations/railkit/railkitClient.js';
import { env } from '../src/config/env.js';
import { APILog } from '../src/models/APILog.js';

const app = createApp();

describe('RailKit Integration Service Layer', () => {
  afterEach(() => {
    setRailkitSdkOverride(null);
  });

  it('normalizes train search results and serves subsequent request from Redis cache', async () => {
    const searchSpy = vi.fn().mockResolvedValue({
      success: true,
      data: [
        {
          train_no: '12951',
          train_name: 'MUMBAI RAJDHANI',
          from_stn_code: 'NDLS',
          from_stn_name: 'NEW DELHI',
          to_stn_code: 'BCT',
          to_stn_name: 'MUMBAI CENTRAL',
          from_time: '16:55',
          to_time: '08:35',
          travel_time: '15:40 hrs',
          running_days: '1111111',
          distance: '1384',
          halts: 8,
        },
      ],
    });
    setRailkitSdkOverride({ configure: vi.fn(), searchTrainBetweenStations: searchSpy });

    const res1 = await request(app).get('/api/v1/rail/trains/search?from=NDLS&to=BCT&date=2026-12-06');
    expect(res1.status).toBe(200);
    expect(res1.body.data.trains[0].trainNumber).toBe('12951');
    expect(res1.body.data.trains[0].trainType).toBe('RAJDHANI');

    const res2 = await request(app).get('/api/v1/rail/trains/search?from=NDLS&to=BCT&date=2026-12-06');
    expect(res2.status).toBe(200);
    expect(res2.body.data.meta.cacheHit).toBe(true);
    expect(searchSpy).toHaveBeenCalledTimes(1);

    const logs = await APILog.find({ endpoint: 'searchTrainBetweenStations' });
    expect(logs.length).toBe(2);
  });

  it('retries transient upstream failures with backoff and succeeds', async () => {
    const availSpy = vi
      .fn()
      .mockResolvedValueOnce({ success: false, statusCode: 503, error: 'Upstream busy' })
      .mockResolvedValueOnce({
        success: true,
        data: {
          train: { trainNo: '12951', trainName: 'MUMBAI RAJDHANI' },
          fare: { baseFare: 1800, reservationCharge: 40, superfastCharge: 45, totalFare: 2200 },
          availability: [{ date: '06-12-2026', availabilityText: 'AVAILABLE-0014', prediction: 'High' }],
        },
      });

    setRailkitSdkOverride({ configure: vi.fn(), getAvailability: availSpy });

    const res = await request(app).get(
      '/api/v1/rail/availability?trainNo=12951&from=NDLS&to=BCT&date=2026-12-06&coach=3A&quota=TQ'
    );
    expect(res.status).toBe(200);
    expect(availSpy).toHaveBeenCalledTimes(2);
    expect(res.body.data.availability[0].availabilityText).toBe('AVAILABLE-0014');
  });

  it('validates PNR and station search inputs before calling RailKit', async () => {
    const resPnr = await request(app).get('/api/v1/rail/pnr/12345');
    expect(resPnr.status).toBe(400);

    const resStn = await request(app).get('/api/v1/rail/stations/search?q=a');
    expect(resStn.status).toBe(400);
  });

  it('returns 503 when RailKit key is unconfigured and never fakes railway data', async () => {
    const prevKey = env.railkitApiKey;
    env.railkitApiKey = '';
    try {
      const res = await request(app).get('/api/v1/rail/pnr/1234567890');
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('RAILKIT_NOT_CONFIGURED');
    } finally {
      env.railkitApiKey = prevKey;
    }
  });
});
