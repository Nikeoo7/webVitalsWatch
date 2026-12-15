import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();
const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];

router.get('/', (_req, res) => {
  const state = mongoose.connection.readyState;
  const healthy = state === 1;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    db: dbStates[state] ?? 'unknown',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

export default router;
