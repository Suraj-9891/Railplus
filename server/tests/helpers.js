import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';

export const app = createApp();

export const createVerifiedAgent = async ({
  email = 'traveler@example.com',
  password = 'Password123',
  role = 'customer',
} = {}) => {
  const agent = request.agent(app);
  const regRes = await agent.post('/api/v1/auth/register').send({
    name: 'Test Traveler',
    email,
    phone: '9876543210',
    password,
  });
  expect(regRes.status).toBe(201);
  const otp = regRes.body.data.devOtp;
  expect(otp).toMatch(/^\d{6}$/);

  const verRes = await agent.post('/api/v1/auth/verify-otp').send({ email, otp });
  expect(verRes.status).toBe(200);

  if (role !== 'customer') {
    await User.findOneAndUpdate({ email }, { role });
  }
  return { agent, user: verRes.body.data.user };
};
