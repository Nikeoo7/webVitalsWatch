import { MeasurementModel } from '../models/Measurement';
import type { SiteDoc } from '../models/Site';
import { getProvider } from '../providers';
import type { Strategy } from '../providers/types';
import { AppError } from '../utils/AppError';
import { assertPublicUrl } from '../utils/assertPublicUrl';
import { runExclusive } from '../utils/mutex';
import { evaluateAlerts } from './alertService';
import type { RunLike } from './alertService';

const inFlight = new Set<string>(); // sites being measured right now

/** Alerts are a bonus: a problem here must never make the check itself look like it failed. */
async function safeEvaluate(site: SiteDoc, run: RunLike) {
  try {
    const created = await evaluateAlerts(site, run);
    if (created > 0) console.log(`[alerts] ${created} new alert(s) for ${site.url}`);
  } catch (err) {
    console.error('[alerts] could not evaluate alerts:', err);
  }
}

/** Measures a site once and saves the result. The scheduler also calls this. */
export async function runSiteCheck(site: SiteDoc) {
  const siteId = site.id as string;
  if (inFlight.has(siteId)) throw new AppError(409, 'A check for this site is already running');
  inFlight.add(siteId);

  try {
    await assertPublicUrl(site.url);

    try {
      const metrics = await runExclusive(() =>
        getProvider().run(site.url, site.strategy as Strategy),
      );
      const measurement = await MeasurementModel.create({
        site: site._id,
        timestamp: new Date(),
        status: 'success',
        ...metrics,
      });
      await safeEvaluate(site, measurement);
      return measurement;
    } catch (err) {
      // Failures are saved too, so the history shows when a site was down.
      const message = err instanceof Error ? err.message : 'Unknown error';
      const failed = await MeasurementModel.create({
        site: site._id,
        timestamp: new Date(),
        status: 'failed',
        error: message.slice(0, 500),
      });
      await safeEvaluate(site, failed);
      throw err;
    }
  } finally {
    inFlight.delete(siteId);
  }
}
