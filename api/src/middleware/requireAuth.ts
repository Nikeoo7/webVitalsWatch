import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/tokens';

/** Protects a route: needs the header  Authorization: Bearer <accessToken> */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AppError(401, 'Missing access token');
  }
  req.userId = verifyAccessToken(header.slice('Bearer '.length));
  next();
};
