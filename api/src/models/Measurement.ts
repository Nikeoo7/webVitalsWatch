import { model, Schema, type Types } from 'mongoose';
import { env } from '../config/env';

const measurementSchema = new Schema(
  {
    timestamp: { type: Date, required: true }, // when the check ran (the time-series "timeField")
    site: { type: Schema.Types.ObjectId, ref: 'Site', required: true }, // the "metaField"
    status: { type: String, enum: ['success', 'failed'], required: true },
    performanceScore: Number, // 0-100
    lcp: Number, // Largest Contentful Paint, ms
    tbt: Number, // Total Blocking Time, ms
    cls: Number, // Cumulative Layout Shift, unitless
    fcp: Number, // First Contentful Paint, ms
    error: String, // set when status is 'failed'
  },
  {
    versionKey: false,
    ...(env.MEASUREMENTS_TIME_SERIES
      ? {
          // MongoDB stores these in a compact, time-ordered layout built for this kind of data.
          timeseries: {
            timeField: 'timestamp',
            metaField: 'site',
            granularity: 'hours' as const,
          },
          expireAfterSeconds: 60 * 60 * 24 * 180, // old measurements are deleted after 180 days
        }
      : {}),
  },
);

if (!env.MEASUREMENTS_TIME_SERIES) {
  measurementSchema.index({ site: 1, timestamp: -1 });
}

export const MeasurementModel = model('Measurement', measurementSchema);

// Typed by the fields it reads (not by the full Mongoose document type), so it accepts the
// documents returned by create() and find() alike.
interface MeasurementLike {
  id: string;
  site: Types.ObjectId;
  timestamp: Date;
  status: string;
  performanceScore?: number | null;
  lcp?: number | null;
  tbt?: number | null;
  cls?: number | null;
  fcp?: number | null;
  error?: string | null;
}

export function toPublicMeasurement(m: MeasurementLike) {
  return {
    id: m.id,
    siteId: m.site.toString(),
    timestamp: m.timestamp,
    status: m.status,
    performanceScore: m.performanceScore ?? null,
    lcp: m.lcp ?? null,
    tbt: m.tbt ?? null,
    cls: m.cls ?? null,
    fcp: m.fcp ?? null,
    error: m.error ?? null,
  };
}
