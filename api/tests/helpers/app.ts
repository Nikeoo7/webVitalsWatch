import request from 'supertest';
import { createApp } from '../../src/app';

// One app for the whole test file. supertest starts it on a temporary port for each request.
export const app = createApp();

export interface TestUser {
  id: string;
  email: string;
  token: string;
  /** value for the Authorization header */
  auth: string;
  /** the refresh cookie, ready for the Cookie header */
  cookie: string;
}

/** The "name=value" part of every Set-Cookie header, joined for a Cookie request header. */
export function cookieFrom(res: request.Response): string {
  const raw = (res.headers['set-cookie'] ?? []) as unknown as string[];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

export const PASSWORD = 'correct-horse-battery';

export async function registerUser(name: string): Promise<TestUser> {
  const email = `${name.toLowerCase()}@example.com`;
  const res = await request(app).post('/api/auth/register').send({ name, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    id: res.body.user.id,
    email,
    token: res.body.accessToken,
    auth: `Bearer ${res.body.accessToken}`,
    cookie: cookieFrom(res),
  };
}

export async function createSite(user: TestUser, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/sites')
    .set('Authorization', user.auth)
    .send({ name: 'My shop', url: 'https://example.com/', ...overrides });
  if (res.status !== 201) throw new Error(`createSite failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.site as { id: string; name: string; url: string };
}
