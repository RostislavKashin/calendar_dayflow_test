import { defineConfig, devices } from '@playwright/test'

const appUrl = 'http://127.0.0.1:5181'
const apiUrl = 'http://127.0.0.1:8001'
const testBuild = '../.dayflow/e2e-dist'
const database = process.env.TEST_DATABASE_URL || 'postgresql+psycopg://dayflow:dayflow_dev@localhost:5432/dayflow_test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: appUrl,
    timezoneId: 'Europe/Moscow',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'uv run --locked alembic upgrade head && uv run --locked uvicorn tests.e2e_app:app --host 127.0.0.1 --port 8001',
      cwd: '../backend',
      env: { DATABASE_URL: database, CORS_ORIGINS: appUrl, COOKIE_SECURE: 'false' },
      url: `${apiUrl}/api/health`,
    },
    {
      command: [
        `npm run build -- --outDir ${testBuild} --emptyOutDir --bypass-lock`,
        `npm exec -- vite preview --host 127.0.0.1 --port 5181 --strictPort --outDir ${testBuild} --bypass-lock`,
      ].join(' && '),
      env: { API_PROXY_TARGET: apiUrl },
      url: appUrl,
    },
  ],
})
