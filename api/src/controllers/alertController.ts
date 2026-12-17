import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { AlertModel, toPublicAlert } from '../models/Alert';
import { AppError } from '../utils/AppError';
import { currentUserId } from '../utils/findOwnedSite';

const listQuerySchema = z.object({
  unread: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** GET /api/alerts?unread=true&limit=50 */
export const listAlerts: RequestHandler = async (req, res) => {
  const userId = currentUserId(req);
  const { unread, limit } = listQuerySchema.parse(req.query);

  const [alerts, unreadCount] = await Promise.all([
    AlertModel.find({ user: userId, ...(unread === 'true' ? { readAt: null } : {}) })
      .sort({ createdAt: -1 })
      .limit(limit),
    AlertModel.countDocuments({ user: userId, readAt: null }),
  ]);

  res.json({ alerts: alerts.map(toPublicAlert), unreadCount });
};

/** GET /api/alerts/unread-count: small and cheap, used by the bell in the navbar */
export const getUnreadCount: RequestHandler = async (req, res) => {
  const unreadCount = await AlertModel.countDocuments({ user: currentUserId(req), readAt: null });
  res.json({ unreadCount });
};

/** PATCH /api/alerts/:id/read */
export const markRead: RequestHandler = async (req, res) => {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw new AppError(404, 'Alert not found');

  // Same ownership rule as sites: the alert must belong to the logged-in user.
  const alert = await AlertModel.findOne({ _id: id, user: currentUserId(req) });
  if (!alert) throw new AppError(404, 'Alert not found');

  if (!alert.readAt) {
    alert.readAt = new Date();
    await alert.save();
  }
  res.json({ alert: toPublicAlert(alert) });
};

/** POST /api/alerts/read-all */
export const markAllRead: RequestHandler = async (req, res) => {
  const result = await AlertModel.updateMany(
    { user: currentUserId(req), readAt: null },
    { $set: { readAt: new Date() } },
  );
  res.json({ updated: result.modifiedCount });
};
