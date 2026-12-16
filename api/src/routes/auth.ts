import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, refresh, register } from '../controllers/authController';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { loginSchema, registerSchema } from '../validators/auth';

const router = Router();

// Slows down password-guessing: at most 100 attempts per IP every 15 minutes.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts, please try again later' } },
});

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

export default router;
