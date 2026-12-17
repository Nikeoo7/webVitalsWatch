import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AlertModel } from '../../src/models/Alert';
import { MeasurementModel } from '../../src/models/Measurement';
import { SiteModel } from '../../src/models/Site';
import { app, createSite, registerUser } from '../helpers/app';
import type { TestUser } from '../helpers/app';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

let alice: TestUser;
beforeEach(async () => {
  alice = await registerUser('Alice');
});

const post = (body: unknown, user = alice) =>
  request(app).post('/api/sites').set('Authorization', user.auth).send(body as object);

describe('authentication', () => {
  it('every sites route needs a token', async () => {
    expect((await request(app).get('/api/sites')).status).toBe(401);
    expect((await request(app).post('/api/sites').send({})).status).toBe(401);
    expect((await request(app).get('/api/sites/anything')).status).toBe(401);
  });
});

describe('POST /api/sites', () => {
  it('creates a site that belongs to the logged-in user (mobile by default)', async () => {
    const res = await post({ name: 'My shop', url: 'https://example.com/' });

    expect(res.status).toBe(201);
    expect(res.body.site).toMatchObject({
      name: 'My shop',
      url: 'https://example.com/',
      strategy: 'mobile',
      isActive: true,
      alertsEnabled: true,
    });
    expect(res.body.site).not.toHaveProperty('user'); // the owner id is not exposed

    const saved = await SiteModel.findById(res.body.site.id);
    expect(saved?.user.toString()).toBe(alice.id);
  });

  it('removes the #fragment from the URL', async () => {
    const res = await post({ name: 'Shop', url: 'https://example.com/pricing#top' });
    expect(res.body.site.url).toBe('https://example.com/pricing');
  });

  it.each([
    ['localhost', 'http://localhost:3000/'],
    ['a private IP', 'http://192.168.1.10/'],
    ['the loopback IP', 'http://127.0.0.1/'],
    ['a .local name', 'http://printer.local/'],
    ['a non-http URL', 'ftp://example.com/'],
    ['plain text', 'not a url'],
  ])('rejects %s', async (_label, url) => {
    const res = await post({ name: 'Bad', url });
    expect(res.status).toBe(400);
  });

  it('rejects a URL the same user already monitors, but another user may add it', async () => {
    await createSite(alice);
    expect((await post({ name: 'Again', url: 'https://example.com/' })).status).toBe(409);

    const bob = await registerUser('Bob');
    expect((await post({ name: 'Mine too', url: 'https://example.com/' }, bob)).status).toBe(201);
  });

  it('allows at most 10 sites per user', async () => {
    for (let i = 1; i <= 10; i++) {
      await createSite(alice, { name: `Site ${i}`, url: `https://example.com/page-${i}` });
    }
    const res = await post({ name: 'One too many', url: 'https://example.com/page-11' });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/sites', () => {
  it('returns each site with its latest run, latest success and unread alert count', async () => {
    const site = await createSite(alice);
    const day = 24 * 60 * 60 * 1000;
    await MeasurementModel.create({
      site: site.id,
      timestamp: new Date(Date.now() - day),
      status: 'success',
      lcp: 2100,
    });
    await MeasurementModel.create({
      site: site.id,
      timestamp: new Date(),
      status: 'failed',
      error: 'Timeout',
    });
    await AlertModel.create({
      user: alice.id,
      site: site.id,
      siteName: site.name,
      type: 'down',
      message: 'down',
    });

    const res = await request(app).get('/api/sites').set('Authorization', alice.auth);

    expect(res.status).toBe(200);
    expect(res.body.sites).toHaveLength(1);
    expect(res.body.sites[0].latest.status).toBe('failed');
    expect(res.body.sites[0].latestSuccess).toMatchObject({ status: 'success', lcp: 2100 });
    expect(res.body.sites[0].unreadAlerts).toBe(1);
  });
});

describe('PATCH /api/sites/:id', () => {
  it('updates name, strategy, pause and mute', async () => {
    const site = await createSite(alice);
    const res = await request(app)
      .patch(`/api/sites/${site.id}`)
      .set('Authorization', alice.auth)
      .send({ name: 'Renamed', strategy: 'desktop', isActive: false, alertsEnabled: false });

    expect(res.status).toBe(200);
    expect(res.body.site).toMatchObject({
      name: 'Renamed',
      strategy: 'desktop',
      isActive: false,
      alertsEnabled: false,
    });
  });

  it('cannot change the URL (its history belongs to that exact URL)', async () => {
    const site = await createSite(alice);
    const res = await request(app)
      .patch(`/api/sites/${site.id}`)
      .set('Authorization', alice.auth)
      .send({ url: 'https://evil.example/' });

    expect(res.status).toBe(400); // the unknown field is dropped, leaving nothing to update
    expect((await SiteModel.findById(site.id))?.url).toBe('https://example.com/');
  });

  it('rejects an empty update', async () => {
    const site = await createSite(alice);
    const res = await request(app)
      .patch(`/api/sites/${site.id}`)
      .set('Authorization', alice.auth)
      .send({});
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/sites/:id', () => {
  it('deletes the site together with its measurements and alerts', async () => {
    const site = await createSite(alice);
    await MeasurementModel.create({ site: site.id, timestamp: new Date(), status: 'success', lcp: 2000 });
    await AlertModel.create({
      user: alice.id,
      site: site.id,
      siteName: site.name,
      type: 'down',
      message: 'down',
    });

    const res = await request(app).delete(`/api/sites/${site.id}`).set('Authorization', alice.auth);

    expect(res.status).toBe(204);
    expect(await SiteModel.countDocuments()).toBe(0);
    expect(await MeasurementModel.countDocuments()).toBe(0);
    expect(await AlertModel.countDocuments()).toBe(0);
  });

  it('answers 404 for an id that is not a valid ObjectId', async () => {
    const res = await request(app).get('/api/sites/abc').set('Authorization', alice.auth);
    expect(res.status).toBe(404);
  });
});

describe('GET /api/sites/:id/measurements', () => {
  it('returns history oldest first and respects ?days', async () => {
    const site = await createSite(alice);
    const day = 24 * 60 * 60 * 1000;
    for (const daysAgo of [40, 3, 1]) {
      await MeasurementModel.create({
        site: site.id,
        timestamp: new Date(Date.now() - daysAgo * day),
        status: 'success',
        lcp: 2000 + daysAgo,
      });
    }

    const res = await request(app)
      .get(`/api/sites/${site.id}/measurements?days=7`)
      .set('Authorization', alice.auth);

    expect(res.status).toBe(200);
    expect(res.body.measurements.map((m: { lcp: number }) => m.lcp)).toEqual([2003, 2001]);
  });
});
