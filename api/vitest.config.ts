import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Bcrypt (cost 12) is deliberately slow, so give each test some room.
    testTimeout: 20_000,
    // The first run downloads a MongoDB binary (about 100-200 MB), so give hooks plenty of time.
    hookTimeout: 180_000,
    // These values are set BEFORE the app code loads, so tests never read your real api/.env
    // and can never touch your Atlas database. (dotenv does not override variables already set.)
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:1/never-used-in-tests',
      JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret-0123456789',
      JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret-0123456789',
      MEASUREMENTS_TIME_SERIES: 'false',
      CHECK_COOLDOWN_SECONDS: '60',
      SCHEDULER_ENABLED: 'false',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/scripts/**'],
    },
  },
});
