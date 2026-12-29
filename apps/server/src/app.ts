import type { ApiError } from '@netfixr/shared'
import Fastify, { type FastifyInstance } from 'fastify'
import { ZodError } from 'zod'
import { HttpError } from './http-error.ts'
import { registerSessionRoutes } from './sessions/session-routes.ts'
import type { SessionStore } from './sessions/session-store.ts'

const isClientError = (error: unknown): boolean => {
  const statusCode = (error as { statusCode?: unknown }).statusCode
  return typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500
}

export const buildApp = (store: SessionStore, options: { logger: boolean }): FastifyInstance => {
  const app = Fastify({ logger: options.logger })

  app.setErrorHandler((error, request, reply) => {
    const send = (statusCode: number, code: ApiError['error']) =>
      reply.code(statusCode).send({ error: code } satisfies ApiError)

    if (error instanceof HttpError) {
      return send(error.statusCode, error.code)
    }

    if (error instanceof ZodError || isClientError(error)) {
      return send(400, 'invalidRequest')
    }

    request.log.error(error)
    return send(500, 'internal')
  })

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ error: 'notFound' } satisfies ApiError),
  )

  registerSessionRoutes(app, store)
  return app
}
