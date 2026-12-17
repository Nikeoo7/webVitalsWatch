import { isValidObjectId, model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const STRATEGIES = ['mobile', 'desktop'] as const;

const siteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true },
    strategy: { type: String, enum: STRATEGIES, default: 'mobile' },
    isActive: { type: Boolean, default: true }, // inactive sites are skipped by the scheduler
    alertsEnabled: { type: Boolean, default: true }, // false = checks still run, no alerts are created
  },
  { timestamps: true },
);

// One user can't add the same URL twice. This compound index also makes
// "all sites of this user" queries fast, because user is its first field.
siteSchema.index({ user: 1, url: 1 }, { unique: true });

export type SiteDoc = HydratedDocument<InferSchemaType<typeof siteSchema>>;
export const SiteModel = model('Site', siteSchema);

export { isValidObjectId };

/** The only shape of a site we send to clients. */
export function toPublicSite(site: SiteDoc) {
  return {
    id: site.id as string,
    name: site.name,
    url: site.url,
    strategy: site.strategy,
    isActive: site.isActive,
    alertsEnabled: site.alertsEnabled,
    createdAt: site.get('createdAt') as Date,
  };
}
