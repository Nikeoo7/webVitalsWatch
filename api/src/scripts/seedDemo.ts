/**
 * Creates a demo site with six normal days of history and then one bad check, so you can watch the
 * alerts appear without waiting for a real regression.
 *
 *   npm run demo:seed -w api -- you@example.com
 *
 * Safe to run again: it replaces its own demo site. Delete the site from the dashboard when done.
 */
import { connectDB, disconnectDB } from '../config/db';
import { AlertModel } from '../models/Alert';
import { MeasurementModel } from '../models/Measurement';
import { SiteModel } from '../models/Site';
import { UserModel } from '../models/User';
import { evaluateAlerts } from '../services/alertService';

const DEMO_URL = 'https://demo.example.invalid/';
const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error('Usage: npm run demo:seed -w api -- you@example.com');
    process.exit(1);
  }

  await connectDB();
  const user = await UserModel.findOne({ email });
  if (!user) {
    console.error(`No user with the email ${email}. Register in the app first.`);
    await disconnectDB();
    process.exit(1);
  }

  // start from a clean slate
  const old = await SiteModel.findOne({ user: user._id, url: DEMO_URL });
  if (old) {
    await MeasurementModel.deleteMany({ site: old._id });
    await AlertModel.deleteMany({ site: old._id });
    await old.deleteOne();
  }

  const site = await SiteModel.create({
    user: user._id,
    name: 'Demo (synthetic data)',
    url: DEMO_URL,
    strategy: 'mobile',
    isActive: false, // so the scheduler never tries to measure the fake address
    alertsEnabled: true,
  });

  // six normal days
  const normal = [
    { lcp: 2380, tbt: 170, cls: 0.04, performanceScore: 89 },
    { lcp: 2450, tbt: 190, cls: 0.05, performanceScore: 88 },
    { lcp: 2410, tbt: 180, cls: 0.05, performanceScore: 88 },
    { lcp: 2520, tbt: 200, cls: 0.06, performanceScore: 87 },
    { lcp: 2400, tbt: 175, cls: 0.05, performanceScore: 89 },
    { lcp: 2430, tbt: 185, cls: 0.05, performanceScore: 88 },
  ];
  const now = Date.now();
  for (const [i, run] of normal.entries()) {
    await MeasurementModel.create({
      site: site._id,
      timestamp: new Date(now - (normal.length - i) * DAY),
      status: 'success',
      fcp: 1200,
      ...run,
    });
  }

  // today: a slow release
  const bad = await MeasurementModel.create({
    site: site._id,
    timestamp: new Date(now),
    status: 'success',
    fcp: 2100,
    lcp: 4800,
    tbt: 720,
    cls: 0.18,
    performanceScore: 52,
  });

  const created = await evaluateAlerts(site, bad);
  console.log(`Created the demo site and ${created} alert(s). Open the dashboard to see them.`);
  await disconnectDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
