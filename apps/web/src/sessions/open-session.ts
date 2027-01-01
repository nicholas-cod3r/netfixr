import { findScenario } from '@netfixr/content'
import { createLocalSession, type GameSession } from '@netfixr/engine'
import {
  checkResultSchema,
  createSessionResponseSchema,
  dispatchResultSchema,
  saveGameSchema,
  visibleStateSchema,
} from '@netfixr/shared'
import type { z } from 'zod'

export type OpenSession = (scenarioId: string) => Promise<GameSession>

/** The engine runs in this browser. */
export const openLocalSession: OpenSession = async (scenarioId) => {
  const scenario = findScenario(scenarioId)

  if (!scenario) {
    throw new Error(`Unknown scenario: ${scenarioId}`)
  }

  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1))
  return createLocalSession(scenario, seed)
}

const request = async <T>(
  schema: z.ZodType<T>,
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
): Promise<T> => {
  const response = await fetch(url, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  })

  if (!response.ok) {
    throw new Error(`${method} ${url} failed with status ${response.status}`)
  }

  return schema.parse(await response.json())
}

/** The engine runs on the server; only visible state ever arrives here. */
export const openRemoteSession: OpenSession = async (scenarioId) => {
  const { sessionId } = await request(createSessionResponseSchema, 'POST', '/api/sessions', {
    scenarioId,
  })

  const url = `/api/sessions/${sessionId}`
  return {
    view: () => request(visibleStateSchema, 'GET', url),
    dispatch: (command) => request(dispatchResultSchema, 'POST', `${url}/commands`, command),
    check: () => request(checkResultSchema, 'POST', `${url}/check`),
    save: () => request(saveGameSchema, 'GET', `${url}/save`),
  }
}
