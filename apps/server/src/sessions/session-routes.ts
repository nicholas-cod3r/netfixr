import { randomInt } from 'node:crypto'
import { findScenario } from '@netfixr/content'
import { createLocalSession, type GameSession } from '@netfixr/engine'
import { commandSchema, createSessionRequestSchema } from '@netfixr/shared'
import type { FastifyInstance } from 'fastify'
import { HttpError } from '../http-error.ts'
import type { SessionStore } from './session-store.ts'

interface SessionParams {
  Params: { sessionId: string }
}

export const registerSessionRoutes = (app: FastifyInstance, store: SessionStore): void => {
  const requireSession = (sessionId: string): GameSession => {
    const session = store.get(sessionId)

    if (!session) {
      throw new HttpError(404, 'unknownSession')
    }

    return session
  }

  app.post('/api/sessions', async (request, reply) => {
    const { scenarioId } = createSessionRequestSchema.parse(request.body)
    const scenario = findScenario(scenarioId)

    if (!scenario) {
      throw new HttpError(404, 'unknownScenario')
    }

    const session = createLocalSession(scenario, randomInt(2 ** 31))
    reply.code(201)
    return { sessionId: store.add(session), view: await session.view() }
  })

  app.get<SessionParams>('/api/sessions/:sessionId', (request) =>
    requireSession(request.params.sessionId).view(),
  )

  app.post<SessionParams>('/api/sessions/:sessionId/commands', (request) =>
    requireSession(request.params.sessionId).dispatch(commandSchema.parse(request.body)),
  )

  app.post<SessionParams>('/api/sessions/:sessionId/check', (request) =>
    requireSession(request.params.sessionId).check(),
  )

  app.get<SessionParams>('/api/sessions/:sessionId/save', (request) =>
    requireSession(request.params.sessionId).save(),
  )
}
