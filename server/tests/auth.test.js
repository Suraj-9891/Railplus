import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { app, createVerifiedAgent } from './helpers.js';
import { setFirebaseVerifierOverride } from '../src/config/firebase.js';

describe('Authentication, Sessions, and RBAC', () => {
  afterEach(() => {
    setFirebaseVerifierOverride(null);
  });
  it('registers, verifies OTP, sets HTTP-only cookies, and fetches /me', async () => {
    const { agent, user } = await createVerifiedAgent();
    expect(user.email).toBe('traveler@example.com');

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('traveler@example.com');
  });

  it('locks account after 5 failed login attempts', async () => {
    await createVerifiedAgent({ email: 'lock@example.com' });
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'lock@example.com', password: 'WrongPassword1' });
      expect(res.status).toBe(401);
    }
    const lockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'lock@example.com', password: 'Password123' });
    expect(lockedRes.status).toBe(423);
  });

  it('supports device session listing and revocation', async () => {
    const { agent } = await createVerifiedAgent({ email: 'sess@example.com' });
    const listRes = await agent.get('/api/v1/auth/sessions');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.sessions.length).toBe(1);

    const sid = listRes.body.data.sessions[0]._id;
    const revRes = await agent.delete(`/api/v1/auth/sessions/${sid}`);
    expect(revRes.status).toBe(200);
  });

  it('supports forgot-password and reset-password flow', async () => {
    await createVerifiedAgent({ email: 'reset@example.com' });
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(forgotRes.status).toBe(200);

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'reset@example.com',
      otp: forgotRes.body.data.devOtp,
      newPassword: 'NewPassword456',
    });
    expect(resetRes.status).toBe(200);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reset@example.com', password: 'NewPassword456' });
    expect(loginRes.status).toBe(200);
  });

  it('enforces RBAC between customer, support_agent, and admin', async () => {
    const { agent: customerAgent } = await createVerifiedAgent({ email: 'cust@example.com' });
    const { agent: supportAgent } = await createVerifiedAgent({
      email: 'support@example.com',
      role: 'support_agent',
    });
    const { agent: adminAgent } = await createVerifiedAgent({
      email: 'admin@example.com',
      role: 'admin',
    });

    // Unauthenticated
    const unauth = await request(app).get('/api/v1/admin/analytics');
    expect(unauth.status).toBe(401);

    // Customer blocked from admin
    const custAdmin = await customerAgent.get('/api/v1/admin/analytics');
    expect(custAdmin.status).toBe(403);

    // Support agent allowed on support tickets, blocked on admin settings
    const supTickets = await supportAgent.get('/api/v1/admin/support/tickets');
    expect(supTickets.status).toBe(200);
    const supSettings = await supportAgent.get('/api/v1/admin/settings');
    expect(supSettings.status).toBe(403);

    // Admin allowed on analytics
    const admRes = await adminAgent.get('/api/v1/admin/analytics');
    expect(admRes.status).toBe(200);
  });

  it('allows Google Firebase login for customers and blocks admins/staff', async () => {
    setFirebaseVerifierOverride(async (token) => {
      if (token === 'valid_customer_token') {
        return {
          uid: 'fb_uid_cust_1',
          email: 'googleuser@example.com',
          email_verified: true,
          name: 'Google Traveler',
          picture: 'https://example.com/avatar.png',
        };
      }
      if (token === 'valid_admin_token') {
        return {
          uid: 'fb_uid_admin_1',
          email: 'adminonly@example.com',
          email_verified: true,
          name: 'Admin User',
        };
      }
      throw new Error('Invalid token');
    });

    // New customer signs in via Google
    const custRes = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: 'valid_customer_token' });
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.user.role).toBe('customer');
    expect(custRes.body.data.user.authProvider).toBe('google');

    // Create an admin with adminonly@example.com and ensure Google login is blocked
    await createVerifiedAgent({ email: 'adminonly@example.com', role: 'admin' });
    const adminGoogleRes = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: 'valid_admin_token' });
    expect(adminGoogleRes.status).toBe(403);
    expect(adminGoogleRes.body.error.code).toBe('GOOGLE_LOGIN_CUSTOMER_ONLY');
  });
});
