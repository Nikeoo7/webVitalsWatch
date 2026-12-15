import 'dotenv/config';
import express from 'express';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(express.json());

app.get('/', (_req, res) => {
  res.json({ name: 'webvitals-watch-api', status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
