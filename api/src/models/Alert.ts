import { model, Schema, type Types } from 'mongoose';
import { METRIC_KEYS } from '../utils/vitals';

export const ALERT_TYPES = ['regression', 'poor', 'down'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

const alertSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    site: { type: Schema.Types.ObjectId, ref: 'Site', required: true },
    siteName: { type: String, required: true }, // a copy, so the list reads well without a join
    type: { type: String, enum: ALERT_TYPES, required: true },
    metric: { type: String, enum: METRIC_KEYS }, // absent for "down" alerts
    message: { type: String, required: true },
    before: Number,
    after: Number,
    readAt: { type: Date, default: null }, // null means unread
  },
  { timestamps: true, versionKey: false },
);

// "my unread alerts, newest first"
alertSchema.index({ user: 1, readAt: 1, createdAt: -1 });
// duplicate check: "was there already an alert like this for this site?"
alertSchema.index({ site: 1, type: 1, metric: 1, createdAt: -1 });

export const AlertModel = model('Alert', alertSchema);

interface AlertLike {
  id: string;
  site: Types.ObjectId;
  siteName: string;
  type: string;
  metric?: string | null;
  message: string;
  before?: number | null;
  after?: number | null;
  readAt?: Date | null;
  get(path: string): unknown;
}

export function toPublicAlert(a: AlertLike) {
  return {
    id: a.id,
    siteId: a.site.toString(),
    siteName: a.siteName,
    type: a.type,
    metric: a.metric ?? null,
    message: a.message,
    before: a.before ?? null,
    after: a.after ?? null,
    createdAt: a.get('createdAt') as Date,
    readAt: a.readAt ?? null,
  };
}
