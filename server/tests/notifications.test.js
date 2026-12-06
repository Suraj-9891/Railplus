import { describe, it, expect, afterEach, vi } from 'vitest';
import request from 'supertest';
import { app, createVerifiedAgent } from './helpers.js';
import { env } from '../src/config/env.js';
import { PushSubscription } from '../src/models/PushSubscription.js';
import { notifyUser } from '../src/services/notification.service.js';
import { setWebPushOverride } from '../src/services/push.service.js';

describe('Notifications & Web Push Subscriptions', () => {
  afterEach(() => {
    setWebPushOverride(null);
  });

  it('exposes VAPID public key when configured and hides private key', async () => {
    const prevPub = env.vapidPublicKey;
    const prevPriv = env.vapidPrivateKey;
    env.vapidPublicKey = 'BTestPublicKey123';
    env.vapidPrivateKey = 'TestPrivateSecret456';

    try {
      const res = await request(app).get('/api/v1/notifications/push/vapid-key');
      expect(res.status).toBe(200);
      expect(res.body.data.enabled).toBe(true);
      expect(res.body.data.publicKey).toBe('BTestPublicKey123');
      expect(JSON.stringify(res.body)).not.toContain('TestPrivateSecret456');
    } finally {
      env.vapidPublicKey = prevPub;
      env.vapidPrivateKey = prevPriv;
    }
  });

  it('subscribes, dispatches Web Push on notifyUser, prunes 410 endpoints, and unsubscribes', async () => {
    const { agent, user } = await createVerifiedAgent({ email: 'pushuser@example.com' });

    const badSub = await agent.post('/api/v1/notifications/push/subscribe').send({});
    expect(badSub.status).toBe(400);

    const subPayload = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test-sub-1',
      keys: { p256dh: 'test_p256dh', auth: 'test_auth' },
    };
    const subRes = await agent.post('/api/v1/notifications/push/subscribe').send(subPayload);
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.active).toBe(true);

    const sendSpy = vi.fn().mockResolvedValue({});
    setWebPushOverride({ sendNotification: sendSpy });

    await notifyUser({
      userId: user._id,
      type: 'PNR_UPDATE',
      title: 'PNR Confirmed',
      message: 'Your ticket is now confirmed',
      link: '/dashboard/bookings',
    });
    expect(sendSpy).toHaveBeenCalledTimes(1);

    // 410 Gone automatically deactivates stale subscription
    setWebPushOverride({
      sendNotification: vi.fn().mockRejectedValue({ statusCode: 410, message: 'Gone' }),
    });
    await notifyUser({
      userId: user._id,
      type: 'SYSTEM',
      title: 'Test Stale Cleanup',
      message: 'Testing 410 cleanup',
    });
    const stored = await PushSubscription.findOne({ endpoint: subPayload.endpoint });
    expect(stored.isActive).toBe(false);

    const unsubRes = await agent
      .delete('/api/v1/notifications/push/unsubscribe')
      .send({ endpoint: subPayload.endpoint });
    expect(unsubRes.status).toBe(200);
  });
});
