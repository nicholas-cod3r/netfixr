import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const complete = { statements: 100, branches: 100, functions: 100, lines: 100 }

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['packages/*/src/**/*.test.ts', 'apps/server/src/**/*.test.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'web',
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
