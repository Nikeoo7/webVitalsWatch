import bcrypt from 'bcryptjs';
import type { RequestHandler, Response } from 'express';
import { env } from '../config/env';
import { RefreshTokenModel } from '../models/RefreshToken';
import { toPublicUser, UserModel } from '../models/User';
import { AppError } from '../utils/AppError';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens';

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

// httpOnly: JavaScript in the browser can't read it, so XSS can't steal it.
// path: the browser only sends it to /api/auth/*, not to every request.
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/auth',
};

/** Creates a new refresh token (saved hashed in the DB + sent as a cookie) and an access token. */
async function startSession(res: Response, userId: string): Promise<string> {
  const refreshToken = signRefreshToken(userId);
  await RefreshTokenModel.create({
    user: userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: REFRESH_TTL_MS });
  return signAccessToken(userId);
}

export const register: RequestHandler = async (req, res) => {
  const { name, email, password } = req.body;

  if (await UserModel.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await UserModel.create({ name, email, passwordHash });
  const accessToken = await startSession(res, user.id);

  res.status(201).json({ user: toPublicUser(user), accessToken });
};

export const login: RequestHandler = async (req, res) => {
  const { email, password } = req.body;

  const user = await UserModel.findOne({ email }).select('+passwordHash');
  const passwordOk = user ? await bcrypt.compare(password, user.passwordHash) : false;

  // Same message for "no such user" and "wrong password" so attackers can't probe which emails exist.
  if (!user || !passwordOk) {
    throw new AppError(401, 'Invalid email or password');
  }

  const accessToken = await startSession(res, user.id);
  res.json({ user: toPublicUser(user), accessToken });
};

export const refresh: RequestHandler = async (req, res) => {
  const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError(401, 'No session, please log in');

  const userId = verifyRefreshToken(token);

  // Rotation: a refresh token works exactly once. We delete it as we use it.
  const stored = await RefreshTokenModel.findOneAndDelete({ tokenHash: hashToken(token) });
  if (!stored) {
    // A valid token that is not in the DB was already used: likely stolen. Revoke every session.
    await RefreshTokenModel.deleteMany({ user: userId });
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw new AppError(401, 'Session expired, please log in again');
  }

  const user = await UserModel.findById(userId);
  if (!user) throw new AppError(401, 'Account no longer exists');

  const accessToken = await startSession(res, user.id);
  res.json({ user: toPublicUser(user), accessToken });
};

export const logout: RequestHandler = async (req, res) => {
  const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
  if (token) await RefreshTokenModel.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
};

export const me: RequestHandler = async (req, res) => {
  const user = await UserModel.findById(req.userId);
  if (!user) throw new AppError(404, 'User not found');
  res.json({ user: toPublicUser(user) });
};
