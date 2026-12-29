import { defineConfig } from '@playwright/test'
const origin = 'http://127.0.0.1:5418'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 45000,
  use: {
    actionTimeout: 8000,
    baseURL: origin,
    viewport: { width: 1440, height: 960 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'npm run dev',
    url: origin + '/api/auth/session',
    timeout: 90000,
    reuseExistingServer: false,
    env: {
      APP_ORIGIN: origin,
      PORT: '5418',
      BRIEFCOVE_TEST: '1',
      NODE_ENV: 'development',
      DATABASE_URL: '',
      SMTP_URL: '',
      MAIL_FROM: '',
      SUPABASE_URL: '',
      SUPABASE_PUBLISHABLE_KEY: '',
    },
  },
})
