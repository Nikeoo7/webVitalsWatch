import type { RequestHandler } from 'express';
import { MeasurementModel } from '../models/Measurement';
import { SiteModel, toPublicSite } from '../models/Site';
import { AppError } from '../utils/AppError';
import { currentUserId, findOwnedSite } from '../utils/findOwnedSite';

const MAX_SITES_PER_USER = 10;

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
  await MeasurementModel.deleteMany({ site: site._id }); // the history goes with the site
  await site.deleteOne();
  res.status(204).end();
};
