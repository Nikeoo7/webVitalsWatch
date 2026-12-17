import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AlertModel } from '../../src/models/Alert';
import { MeasurementModel } from '../../src/models/Measurement';
import { SiteModel } from '../../src/models/Site';
import { evaluateAlerts } from '../../src/services/alertService';
import { app, createSite, registerUser } from '../helpers/app';
import type { TestUser } from '../helpers/app';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let alice: TestUser;
let siteId: string;

beforeEach(async () => {
  alice = await registerUser('Alice');
  siteId = (await createSite(alice, { name: 'Shop' })).id;
});

interface Values {
  lcp?: number;
  tbt?: number;
  cls?: number;
  performanceScore?: number;
}

const HEALTHY: Values = { lcp: 2400, tbt: 180, cls: 0.05, performanceScore: 88 };

/** Saves `count` healthy runs on previous days (oldest first), like a site that has been monitored. */
async function seedHealthyHistory(count = 5) {
  for (let i = count; i >= 1; i--) {
    await MeasurementModel.create({
      site: siteId,
      timestamp: new Date(Date.now() - i * DAY),
      status: 'success',
      ...HEALTHY,
    });
  }
}

/** Saves a new run and runs the alert check on it, exactly like checkService does. */
async function newRun(values: Values | { failed: true }, at = new Date()) {
  const run = await MeasurementModel.create(
    'failed' in values
      ? { site: siteId, timestamp: at, status: 'failed', error: 'Timeout' }
      : { site: siteId, timestamp: at, status: 'success', ...values },
  );
  const site = await SiteModel.findById(siteId).orFail();
  return evaluateAlerts(site, run);
}

describe('evaluateAlerts (saves alerts in the database)', () => {
  it('creates the 4 expected alerts for a slow release, owned by the site owner and unread', async () => {
    await seedHealthyHistory();

    const created = await newRun({ lcp: 4800, tbt: 720, cls: 0.18, performanceScore: 52 });

    expect(created).toBe(4);
    const alerts = await AlertModel.find();
    expect(alerts.map((a) => `${a.type}:${a.metric}`).sort()).toEqual([
      'poor:lcp',
      'poor:tbt',
      'regression:cls',
      'regression:performanceScore',
    ]);
    for (const alert of alerts) {
      expect(alert.user.toString()).toBe(alice.id);
      expect(alert.site.toString()).toBe(siteId);
      expect(alert.siteName).toBe('Shop');
      expect(alert.readAt).toBeNull();
    }
  });

  it('creates nothing for a healthy run', async () => {
    await seedHealthyHistory();
    expect(await newRun(HEALTHY)).toBe(0);
    expect(await AlertModel.countDocuments()).toBe(0);
  });

  it('creates nothing for a brand-new site, however slow the first runs are', async () => {
    expect(await newRun({ lcp: 9000 })).toBe(0);
  });

  it('creates nothing while the site is muted', async () => {
    await seedHealthyHistory();
    await SiteModel.updateOne({ _id: siteId }, { alertsEnabled: false });

    expect(await newRun({ lcp: 4800 })).toBe(0);
    expect(await AlertModel.countDocuments()).toBe(0);
  });

  it('creates one "down" alert on the 2nd failure in a row, and not again on the 3rd', async () => {
    await seedHealthyHistory();

    expect(await newRun({ failed: true }, new Date(Date.now() - 2 * HOUR))).toBe(0);
    expect(await newRun({ failed: true }, new Date(Date.now() - 1 * HOUR))).toBe(1);
    expect(await newRun({ failed: true })).toBe(0);

    const alerts = await AlertModel.find();
    expect(alerts).toHaveLength(1);
    expect(alerts[0].type).toBe('down');
    expect(alerts[0].metric).toBeUndefined();
  });
});

describe('duplicate protection', () => {
  // lcp 3000 is a regression against the healthy 2400 ms history. The follow-up runs use 3600 so
  // they are still clearly worse than the (now higher) average: an alert WOULD be created if the
  // duplicate check did not stop it.
  it('does not repeat an alert while the earlier one is still unread', async () => {
    await seedHealthyHistory();

    expect(await newRun({ lcp: 3000 }, new Date(Date.now() - 2 * HOUR))).toBe(1);
    expect(await newRun({ lcp: 3600 }, new Date(Date.now() - 1 * HOUR))).toBe(0);
    expect(await AlertModel.countDocuments()).toBe(1);
  });

  it('still does not repeat it within 24 hours after the alert was read', async () => {
    await seedHealthyHistory();
    await newRun({ lcp: 3000 }, new Date(Date.now() - 2 * HOUR));
    await AlertModel.updateMany({}, { readAt: new Date() });

    expect(await newRun({ lcp: 3600 })).toBe(0);
  });

  it('alerts again once a read alert is older than 24 hours', async () => {
    await seedHealthyHistory();
    await newRun({ lcp: 3000 }, new Date(Date.now() - 2 * HOUR));

    // createdAt cannot be changed through Mongoose (it is immutable), so go to the raw collection
    await AlertModel.collection.updateMany(
      {},
      { $set: { readAt: new Date(), createdAt: new Date(Date.now() - 25 * HOUR) } },
    );

    expect(await newRun({ lcp: 3600 })).toBe(1);
    expect(await AlertModel.countDocuments()).toBe(2);
  });

  it('treats a different metric as a different alert', async () => {
    await seedHealthyHistory();
    expect(await newRun({ ...HEALTHY, lcp: 3000 }, new Date(Date.now() - 2 * HOUR))).toBe(1);
    expect(await newRun({ ...HEALTHY, tbt: 400 }, new Date(Date.now() - 1 * HOUR))).toBe(1);
  });
});

describe('alerts API', () => {
  it('lists alerts newest first with an unread count, then marks one as read', async () => {
    await seedHealthyHistory();
    await newRun({ lcp: 4800, tbt: 720, cls: 0.18, performanceScore: 52 });

    const list = await request(app).get('/api/alerts').set('Authorization', alice.auth);
    expect(list.status).toBe(200);
    expect(list.body.alerts).toHaveLength(4);
    expect(list.body.unreadCount).toBe(4);
    expect(list.body.alerts[0]).toMatchObject({ siteId, siteName: 'Shop', readAt: null });

    const first = list.body.alerts[0].id;
    const read = await request(app).patch(`/api/alerts/${first}/read`).set('Authorization', alice.auth);
    expect(read.status).toBe(200);
    expect(read.body.alert.readAt).not.toBeNull();

    const count = await request(app).get('/api/alerts/unread-count').set('Authorization', alice.auth);
    expect(count.body.unreadCount).toBe(3);

    const unreadOnly = await request(app).get('/api/alerts?unread=true').set('Authorization', alice.auth);
    expect(unreadOnly.body.alerts).toHaveLength(3);
  });

  it('"read all" marks everything as read', async () => {
    await seedHealthyHistory();
    await newRun({ lcp: 4800, tbt: 720, cls: 0.18, performanceScore: 52 });

    const res = await request(app).post('/api/alerts/read-all').set('Authorization', alice.auth);
    expect(res.body.updated).toBe(4);

    const count = await request(app).get('/api/alerts/unread-count').set('Authorization', alice.auth);
    expect(count.body.unreadCount).toBe(0);
  });

  it('answers 404 for an unknown alert id', async () => {
    const res = await request(app).patch('/api/alerts/not-an-id/read').set('Authorization', alice.auth);
    expect(res.status).toBe(404);
  });
});
