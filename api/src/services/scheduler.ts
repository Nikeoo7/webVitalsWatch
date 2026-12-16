import { env } from '../config/env';
import { MeasurementModel } from '../models/Measurement';
import { SiteModel } from '../models/Site';
import { runSiteCheck } from './checkService';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const MAX_CHECKS_PER_TICK = 20; // keeps one tick from running for hours

interface PastRun {
  status: 'success' | 'failed';
  timestamp: Date;
}

/**
 * Decides whether a site needs a new measurement. `recent` is its latest runs, newest first.
 *  - never measured            -> due now
 *  - last run succeeded        -> due once CHECK_INTERVAL_HOURS have passed
 *  - last run failed           -> retry after RETRY_DELAY_MINUTES, up to MAX_RETRIES times,
 *                                 then go back to waiting the full interval
 */
export function isDue(recent: PastRun[], now: number): boolean {
  const last = recent[0];
  if (!last) return true;

  const age = now - last.timestamp.getTime();
  const interval = env.CHECK_INTERVAL_HOURS * HOUR;
  if (last.status === 'success') return age >= interval;

  let failuresInARow = 0;
  for (const run of recent) {
    if (run.status !== 'failed') break;
    failuresInARow++;
  }
  if (failuresInARow > env.MAX_RETRIES) return age >= interval;
  return age >= env.RETRY_DELAY_MINUTES * MINUTE;
}

/** Finds every active site that is due and measures them one by one, longest-waiting first. */
export async function runDueChecks(): Promise<number> {
  const sites = await SiteModel.find({ isActive: true });
  const now = Date.now();

  const due: { site: (typeof sites)[number]; lastAt: number }[] = [];
  for (const site of sites) {
    const recent = await MeasurementModel.find({ site: site._id })
      .sort({ timestamp: -1 })
      .limit(env.MAX_RETRIES + 1);
    if (isDue(recent, now)) due.push({ site, lastAt: recent[0]?.timestamp.getTime() ?? 0 });
  }
  due.sort((a, b) => a.lastAt - b.lastAt);

  let completed = 0;
  for (const { site } of due.slice(0, MAX_CHECKS_PER_TICK)) {
    try {
      await runSiteCheck(site);
      completed++;
    } catch (err) {
      // One broken site must never stop the others. The failure is already saved as a measurement.
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[scheduler] check failed for ${site.url}: ${message}`);
    }
  }
  return completed;
}

let interval: NodeJS.Timeout | undefined;
let firstTick: NodeJS.Timeout | undefined;
let running = false;

async function tick() {
  if (running) return; // the previous tick is still working
  running = true;
  try {
    const completed = await runDueChecks();
    if (completed > 0) console.log(`[scheduler] completed ${completed} check(s)`);
  } catch (err) {
    console.error('[scheduler] tick failed:', err);
  } finally {
    running = false;
  }
}

export function startScheduler(): void {
  if (!env.SCHEDULER_ENABLED) {
    console.log('[scheduler] disabled (set SCHEDULER_ENABLED=true to turn it on)');
    return;
  }
  console.log(
    `[scheduler] on: looking for due sites every ${env.SCHEDULER_TICK_MINUTES} min, ` +
      `measuring each every ${env.CHECK_INTERVAL_HOURS} h`,
  );
  firstTick = setTimeout(tick, 30 * 1000); // let the server settle first
  interval = setInterval(tick, env.SCHEDULER_TICK_MINUTES * MINUTE);
}

export function stopScheduler(): void {
  clearTimeout(firstTick);
  clearInterval(interval);
}
