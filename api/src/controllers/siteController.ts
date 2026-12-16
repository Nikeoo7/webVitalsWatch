import type { Request, RequestHandler } from 'express';
import { isValidObjectId, SiteModel, toPublicSite } from '../models/Site';
import { AppError } from '../utils/AppError';

const MAX_SITES_PER_USER = 10;

function currentUserId(req: Request): string {
  if (!req.userId) throw new AppError(401, 'Not authenticated'); // requireAuth normally prevents this
  return req.userId;
}

/**
 * Loads a site ONLY if it belongs to the logged-in user.
 * Someone else's site gives the same 404 as a site that doesn't exist, so ids can't be probed.
 */
async function findOwnedSite(req: Request) {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw new AppError(404, 'Site not found');

  const site = await SiteModel.findOne({ _id: id, user: currentUserId(req) });
  if (!site) throw new AppError(404, 'Site not found');
  return site;
}

export const listSites: RequestHandler = async (req, res) => {
  const sites = await SiteModel.find({ user: currentUserId(req) }).sort({ createdAt: -1 });
  res.json({ sites: sites.map(toPublicSite), limit: MAX_SITES_PER_USER });
};

export const createSite: RequestHandler = async (req, res) => {
  const userId = currentUserId(req);
  const { name, url, strategy } = req.body;

  if ((await SiteModel.countDocuments({ user: userId })) >= MAX_SITES_PER_USER) {
    throw new AppError(403, `You can monitor up to ${MAX_SITES_PER_USER} sites`);
  }
  if (await SiteModel.exists({ user: userId, url })) {
    throw new AppError(409, 'You are already monitoring this URL');
  }

  const site = await SiteModel.create({ user: userId, name, url, strategy });
  res.status(201).json({ site: toPublicSite(site) });
};

export const getSite: RequestHandler = async (req, res) => {
  res.json({ site: toPublicSite(await findOwnedSite(req)) });
};

export const updateSite: RequestHandler = async (req, res) => {
  const site = await findOwnedSite(req);
  Object.assign(site, req.body);
  await site.save();
  res.json({ site: toPublicSite(site) });
};

export const deleteSite: RequestHandler = async (req, res) => {
  const site = await findOwnedSite(req);
  await site.deleteOne(); // in Step 5 this will also delete the site's measurements
  res.status(204).end();
};
