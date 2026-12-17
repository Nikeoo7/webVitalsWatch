/**
 * The most important tests in the project: one user must never be able to see or change
 * another user's data. Alice owns a site, a measurement and an alert; Bob tries everything.
 */
import mongoose from 'mongoose';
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
let bob: TestUser;
let siteId: string;
let alertId: string;

beforeEach(async () => {
  alice = await registerUser('Alice');
  bob = await registerUser('Bob');

  const site = await createSite(alice, { name: 'Alice private shop', url: 'https://alice-shop.example/' });
  siteId = site.id;
  await MeasurementModel.create({ site: siteId, timestamp: new Date(), status: 'success', lcp: 2000 });
  const alert = await AlertModel.create({
    user: alice.id,
    site: siteId,
    siteName: 'Alice private shop',
    type: 'regression',
    metric: 'lcp',
    message: 'LCP got worse',
  });
  alertId = alert.id;
});

const as = (user: TestUser) => ({
  get: (url: string) => request(app).get(url).set('Authorization', user.auth),
  post: (url: string) => request(app).post(url).set('Authorization', user.auth),
  patch: (url: string) => request(app).patch(url).set('Authorization', user.auth),
  delete: (url: string) => request(app).delete(url).set('Authorization', user.auth),
});

describe('control: the owner can see her own data', () => {
  // Without this, the "Bob sees nothing" tests below could pass simply because nothing exists.
  it('Alice sees her site, its history and her alert', async () => {
    const sites = await as(alice).get('/api/sites');
    expect(sites.body.sites).toHaveLength(1);
    expect(sites.body.sites[0].unreadAlerts).toBe(1);

    expect((await as(alice).get(`/api/sites/${siteId}`)).status).toBe(200);
    expect((await as(alice).get(`/api/sites/${siteId}/measurements`)).body.measurements).toHaveLength(1);

    const alerts = await as(alice).get('/api/alerts');
    expect(alerts.body.alerts).toHaveLength(1);
    expect(alerts.body.unreadCount).toBe(1);
  });
});

describe("Bob cannot reach Alice's sites", () => {
  it('his site list does not include hers', async () => {
    const res = await as(bob).get('/api/sites');
    expect(res.status).toBe(200);
    expect(res.body.sites).toEqual([]);
  });

  it("cannot read her site, its measurements, or start a check on it", async () => {
    expect((await as(bob).get(`/api/sites/${siteId}`)).status).toBe(404);
    expect((await as(bob).get(`/api/sites/${siteId}/measurements`)).status).toBe(404);

    const check = await as(bob).post(`/api/sites/${siteId}/checks`);
    expect(check.status).toBe(404);
    expect(await MeasurementModel.countDocuments({ site: siteId })).toBe(1); // no check was run
  });

  it('cannot change her site', async () => {
    const res = await as(bob).patch(`/api/sites/${siteId}`).send({ name: 'Hacked', isActive: false });

    expect(res.status).toBe(404);
    const site = await SiteModel.findById(siteId);
    expect(site?.name).toBe('Alice private shop');
    expect(site?.isActive).toBe(true);
  });

  it('cannot delete her site, her history or her alerts', async () => {
    const res = await as(bob).delete(`/api/sites/${siteId}`);

    expect(res.status).toBe(404);
    expect(await SiteModel.countDocuments({ _id: siteId })).toBe(1);
    expect(await MeasurementModel.countDocuments({ site: siteId })).toBe(1);
    expect(await AlertModel.countDocuments({ site: siteId })).toBe(1);
  });

  it('gets the same answer for her site as for a site that does not exist', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();

    const hers = await as(bob).get(`/api/sites/${siteId}`);
    const nonexistent = await as(bob).get(`/api/sites/${missingId}`);

    expect(hers.status).toBe(nonexistent.status);
    expect(hers.body).toEqual(nonexistent.body); // so ids cannot be probed
  });

  it('adding the same URL as Alice does not give him access to her site', async () => {
    const res = await as(bob).post('/api/sites').send({ name: 'Mine', url: 'https://alice-shop.example/' });
    expect(res.status).toBe(201);
    expect(res.body.site.id).not.toBe(siteId);

    const history = await as(bob).get(`/api/sites/${res.body.site.id}/measurements`);
    expect(history.body.measurements).toEqual([]); // her measurements are not shared
  });
});

describe("Bob cannot reach Alice's alerts", () => {
  it('sees none of them and an unread count of 0', async () => {
    const list = await as(bob).get('/api/alerts');
    expect(list.body.alerts).toEqual([]);
    expect(list.body.unreadCount).toBe(0);

    expect((await as(bob).get('/api/alerts/unread-count')).body.unreadCount).toBe(0);
  });

  it('cannot mark her alert as read', async () => {
    const res = await as(bob).patch(`/api/alerts/${alertId}/read`);

    expect(res.status).toBe(404);
    expect((await AlertModel.findById(alertId))?.readAt).toBeNull();
  });

  it('"mark all read" only touches his own alerts', async () => {
    const res = await as(bob).post('/api/alerts/read-all');

    expect(res.body.updated).toBe(0);
    expect((await AlertModel.findById(alertId))?.readAt).toBeNull();
  });
});

describe('no token, no data', () => {
  it.each([
    ['GET', '/api/sites'],
    ['GET', '/api/alerts'],
    ['GET', '/api/alerts/unread-count'],
    ['POST', '/api/alerts/read-all'],
  ])('%s %s answers 401', async (method, url) => {
    const res = await request(app)[method.toLowerCase() as 'get' | 'post'](url);
    expect(res.status).toBe(401);
  });
});
