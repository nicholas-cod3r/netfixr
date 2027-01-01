import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const complete = { statements: 100, branches: 100, functions: 100, lines: 100 }

// On Windows, Vitest loads itself twice, and every test fails, when the drive letter of the working directory is
// lowercase, as it is in VS Code. The tests then have to import Vitest with the same lowercase letter.
const vitestEntry = fileURLToPath(import.meta.resolve('vitest')).replaceAll('\\', '/')
const drive = /^[a-z](?=:)/.exec(process.cwd())?.[0]

const alias =
  drive === vitestEntry.charAt(0).toLowerCase()
    ? [{ find: /^vitest$/, replacement: drive + vitestEntry.slice(1) }]
    : []

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          alias,
          environment: 'node',
          include: ['packages/*/src/**/*.test.ts', 'apps/server/src/**/*.test.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'web',
          alias,
          environment: 'jsdom',
          include: ['apps/web/src/**/*.test.{ts,tsx}'],
          setupFiles: ['apps/web/src/test-support/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.{ts,tsx}'],
      // Entry points only wire modules together; the Playwright run covers them.
      exclude: ['**/*.test.{ts,tsx}', '**/test-support/**', '**/main.{ts,tsx}', '**/*.css'],
      thresholds: complete,
    },
  },
})
