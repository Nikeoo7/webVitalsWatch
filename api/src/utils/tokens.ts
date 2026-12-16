import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './AppError';

export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  });
}

export function signRefreshToken(userId: string): string {
  return jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: userId,
    jwtid: crypto.randomUUID(), // makes every refresh token unique
    expiresIn: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
  });
}

function verify(token: string, secret: string, message: string): string {
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === 'string' || !payload.sub) throw new Error('bad payload');
    return payload.sub;
  } catch {
    throw new AppError(401, message);
  }
}

/** Returns the user id stored in the token, or throws a 401. */
export const verifyAccessToken = (token: string) =>
  verify(token, env.JWT_ACCESS_SECRET, 'Invalid or expired access token');

export const verifyRefreshToken = (token: string) =>
  verify(token, env.JWT_REFRESH_SECRET, 'Invalid or expired session, please log in again');

export const hashToken = (token: string) =>
  crypto.createHash('sha256').update(token).digest('hex');
