import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import alertsRouter from './routes/alerts';
import authRouter from './routes/auth';
import healthRouter from './routes/health';
import sitesRouter from './routes/sites';

// Building the app in a function (separate from listen) lets tests create it without a real server.
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/sites', sitesRouter);
  app.use('/api/alerts', alertsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
