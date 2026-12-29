import { randomUUID } from 'node:crypto'
import type { GameSession } from '@netfixr/engine'

export interface SessionStore {
  add(session: GameSession): string
  get(sessionId: string): GameSession | undefined
}

/**
 * Keeps games in memory: they are lost when the server restarts. The cap stops the store from
 * growing without limit; the game that was opened first is dropped.
 */
export const createMemorySessionStore = (capacity: number): SessionStore => {
  const sessions = new Map<string, GameSession>()
  return {
    add: (session) => {
      const [oldest] = sessions.keys()

      if (oldest !== undefined && sessions.size >= capacity) {
        sessions.delete(oldest)
      }

      const sessionId = randomUUID()
      sessions.set(sessionId, session)
      return sessionId
    },
    get: (sessionId) => sessions.get(sessionId),
  }
}
