import type { Request } from 'express';
import { isValidObjectId, SiteModel } from '../models/Site';
import { AppError } from './AppError';

export function currentUserId(req: Request): string {
  if (!req.userId) throw new AppError(401, 'Not authenticated'); // requireAuth normally prevents this
  return req.userId;
}

/**
 * Loads a site ONLY if it belongs to the logged-in user.
 * Someone else's site gives the same 404 as a site that doesn't exist, so ids can't be probed.
 */
export async function findOwnedSite(req: Request) {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw new AppError(404, 'Site not found');

  const site = await SiteModel.findOne({ _id: id, user: currentUserId(req) });
  if (!site) throw new AppError(404, 'Site not found');
  return site;
}
