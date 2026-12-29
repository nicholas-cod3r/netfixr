import { buildApp } from './app.ts'
import { createMemorySessionStore } from './sessions/session-store.ts'

const app = buildApp(createMemorySessionStore(1000), { logger: true })

await app.listen({
  host: process.env['HOST'] ?? '127.0.0.1',
  port: Number(process.env['PORT'] ?? 3000),
})
