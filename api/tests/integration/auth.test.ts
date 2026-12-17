import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RefreshTokenModel } from '../../src/models/RefreshToken';
import { UserModel } from '../../src/models/User';
import { app, cookieFrom, PASSWORD, registerUser } from '../helpers/app';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe('POST /api/auth/register', () => {
  it('creates the account, returns an access token and sets a refresh cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'Alice@Example.com', password: PASSWORD });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Alice', email: 'alice@example.com' }); // lowercased
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(typeof res.body.accessToken).toBe('string');

    const setCookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(setCookie).toContain('refreshToken=');
    expect(setCookie).toContain('HttpOnly'); // JavaScript in the browser cannot read it
    expect(setCookie).toContain('Path=/api/auth'); // only sent to the auth endpoints
  });

  it('never stores the plain password', async () => {
    await registerUser('Alice');
    const user = await UserModel.findOne({ email: 'alice@example.com' }).select('+passwordHash');

    expect(user?.passwordHash).not.toBe(PASSWORD);
    expect(user?.passwordHash.startsWith('$2')).toBe(true); // a bcrypt hash
  });

  it('stores only a hash of the refresh token, never the token itself', async () => {
    const alice = await registerUser('Alice');
    const stored = await RefreshTokenModel.find();

    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).toHaveLength(64); // SHA-256 in hex
    expect(alice.cookie).not.toContain(stored[0].tokenHash);
  });

  it('rejects an email that is already registered (even in different letter case)', async () => {
    await registerUser('Alice');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'ALICE@example.com', password: PASSWORD });

    expect(res.status).toBe(409);
  });

  it('validates the input', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password', async () => {
    await registerUser('Alice');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await registerUser('Alice');
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body); // attackers can't tell which emails exist
  });
});

describe('GET /api/auth/me', () => {
  it('needs an access token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });

  it('rejects a garbage token and a token signed with a different secret', async () => {
    const alice = await registerUser('Alice');
    const forged = jwt.sign({}, 'x'.repeat(40), { subject: alice.id });

    const garbage = await request(app).get('/api/auth/me').set('Authorization', 'Bearer nonsense');
    const wrongSecret = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);

    expect(garbage.status).toBe(401);
    expect(wrongSecret.status).toBe(401);
  });

  it('returns the logged-in user', async () => {
    const alice = await registerUser('Alice');
    const res = await request(app).get('/api/auth/me').set('Authorization', alice.auth);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: alice.id, email: 'alice@example.com' });
  });
});

describe('refresh token rotation', () => {
  it('needs the cookie', async () => {
    expect((await request(app).post('/api/auth/refresh')).status).toBe(401);
  });

  it('gives a new access token and a NEW refresh cookie', async () => {
    const alice = await registerUser('Alice');
    const res = await request(app).post('/api/auth/refresh').set('Cookie', alice.cookie);

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
    expect(cookieFrom(res)).not.toBe(alice.cookie);
  });

  it('treats a used refresh token as stolen and ends every session of that user', async () => {
    const alice = await registerUser('Alice');

    const first = await request(app).post('/api/auth/refresh').set('Cookie', alice.cookie);
    expect(first.status).toBe(200);
    const newCookie = cookieFrom(first);

    // the OLD cookie is replayed (as a thief would do) ...
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', alice.cookie);
    expect(replay.status).toBe(401);

    // ... and now even the legitimate NEW cookie no longer works
    const afterReplay = await request(app).post('/api/auth/refresh').set('Cookie', newCookie);
    expect(afterReplay.status).toBe(401);
    expect(await RefreshTokenModel.countDocuments()).toBe(0);
  });

  it('logout removes the session', async () => {
    const alice = await registerUser('Alice');

    const out = await request(app).post('/api/auth/logout').set('Cookie', alice.cookie);
    expect(out.status).toBe(204);

    const refresh = await request(app).post('/api/auth/refresh').set('Cookie', alice.cookie);
    expect(refresh.status).toBe(401);
  });
});
