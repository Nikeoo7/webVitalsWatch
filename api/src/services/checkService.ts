import { MeasurementModel } from '../models/Measurement';
import type { SiteDoc } from '../models/Site';
import { getProvider } from '../providers';
import type { Strategy } from '../providers/types';
import { AppError } from '../utils/AppError';
import { assertPublicUrl } from '../utils/assertPublicUrl';
import { runExclusive } from '../utils/mutex';

const inFlight = new Set<string>(); // sites being measured right now

/** Measures a site once and saves the result. The scheduler in Step 6 will call this too. */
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
      return await MeasurementModel.create({
        site: site._id,
        timestamp: new Date(),
        status: 'success',
        ...metrics,
      });
    } catch (err) {
      // Failures are saved too, so the history shows when a site was down.
      const message = err instanceof Error ? err.message : 'Unknown error';
      await MeasurementModel.create({
        site: site._id,
        timestamp: new Date(),
        status: 'failed',
        error: message.slice(0, 500),
      });
      throw err;
    }
  } finally {
    inFlight.delete(siteId);
  }
}
