import { defineConfig, devices } from '@playwright/test'

// Own ports, so that the tests never run against a game that a developer has open.
const WEB_PORT = '5183'
const API_PORT = '3010'

/** The same playthrough runs twice: with the engine in the browser and on the server. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  timeout: 15_000,
  use: {
    ...devices['Desktop Chrome'],
    actionTimeout: 5_000,
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'en-US',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'engine-in-browser', metadata: { path: '/' } },
    { name: 'engine-on-server', metadata: { path: '/?session=remote' } },
  ],
  webServer: [
    {
      command: 'npm run start -w @netfixr/server',
      port: Number(API_PORT),
      env: { PORT: API_PORT },
    },
    {
      // The built client, as players will get it.
      command: `npm run build && npm run preview -w @netfixr/web -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT },
    },
  ],
})
