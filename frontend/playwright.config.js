import { randomBytes, randomUUID } from 'node:crypto'
import { defineConfig } from '@playwright/test'

const python = process.env.PYTHON_COMMAND || 'python'
const database = process.env.BROWSER_TEST_DATABASE ||= `ticket_kata_browser_${randomUUID().replaceAll('-', '')}`

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/teardown.js',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    viewport: { width: 1440, height: 1000 },
    channel: process.env.BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `"${python}" -m uvicorn booking.main:create_app --factory --app-dir ../backend --port 8011`,
      url: 'http://127.0.0.1:8011/docs',
      env: {
        MONGODB_URI: process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017',
        MONGODB_DATABASE: database,
        JWT_SECRET: randomBytes(32).toString('hex'),
        ADMIN_EMAIL: 'organizer@example.com',
        ADMIN_PASSWORD: 'e2e-organizer-password',
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
      port: 5175,
      env: { API_PROXY_TARGET: 'http://127.0.0.1:8011' },
    },
  ],
})
