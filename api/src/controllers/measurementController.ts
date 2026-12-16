import type { RequestHandler } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { MeasurementModel, toPublicMeasurement } from '../models/Measurement';
import { runSiteCheck } from '../services/checkService';
import { AppError } from '../utils/AppError';
import { findOwnedSite } from '../utils/findOwnedSite';

const listQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(180).default(30),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});

/** POST /api/sites/:id/checks: measure the site now. Takes roughly 20-60 seconds. */
export const createCheck: RequestHandler = async (req, res) => {
  const site = await findOwnedSite(req);

  const last = await MeasurementModel.findOne({ site: site._id }).sort({ timestamp: -1 });
  if (last) {
    const waitMs = env.CHECK_COOLDOWN_SECONDS * 1000 - (Date.now() - last.timestamp.getTime());
    if (waitMs > 0) {
      throw new AppError(429, `Please wait ${Math.ceil(waitMs / 1000)}s before checking again`);
    }
  }

  const measurement = await runSiteCheck(site);
  res.status(201).json({ measurement: toPublicMeasurement(measurement) });
};

/** GET /api/sites/:id/measurements?days=30&limit=500: history for the charts, oldest first. */
export const listMeasurements: RequestHandler = async (req, res) => {
  const site = await findOwnedSite(req);
  const { days, limit } = listQuerySchema.parse(req.query);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const newestFirst = await MeasurementModel.find({ site: site._id, timestamp: { $gte: since } })
    .sort({ timestamp: -1 })
    .limit(limit);

  res.json({ measurements: newestFirst.reverse().map(toPublicMeasurement) });
};
