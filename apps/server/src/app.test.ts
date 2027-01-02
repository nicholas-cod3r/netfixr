import { readFileSync } from 'node:fs'
import { findTicket } from '@netfixr/content'
import { createLocalSession, isSolved, replay, type Command } from '@netfixr/engine'
import {
  checkResultSchema,
  createSessionResponseSchema,
  dispatchResultSchema,
  saveGameSchema,
  visibleStateSchema,
} from '@netfixr/shared'
import { describe, expect, it } from 'vitest'
import { buildApp } from './app.ts'
import { createMemorySessionStore, type SessionStore } from './sessions/session-store.ts'

const { scenario } = findTicket('no-internet-secretariat')!

const [solution] = Object.values(
  JSON.parse(
    readFileSync(
      new URL(`../../../packages/content/tickets/${scenario.id}/solutions.json`, import.meta.url),
      'utf8',
    ),
  ) as Record<string, Command[]>,
) as [Command[]]

const newApp = (store: SessionStore = createMemorySessionStore(10)) =>
  buildApp(store, { logger: false })

const startGame = async () => {
  const app = newApp()

  const response = await app.inject({
    method: 'POST',
    url: '/api/sessions',
    payload: { scenarioId: scenario.id },
  })

  expect(response.statusCode).toBe(201)
  const { sessionId, view } = createSessionResponseSchema.parse(response.json())
  const url = `/api/sessions/${sessionId}`
  return { app, url, view, firstBody: response.body }
}

describe('playing on the server', () => {
  it('gives the same views, log and result as playing locally', async () => {
    const { app, url, view } = await startGame()
    const local = createLocalSession(scenario, 1)
    expect(view).toEqual(await local.view())

    const steps: Command[] = [
      { type: 'runTerminal', deviceId: 'pc-02', input: 'ping 8.8.8.8' },
      { type: 'move', roomId: 'attic' },
      { type: 'askHint', level: 1 },
      { type: 'askHint', level: 2 },
      ...solution,
      { type: 'askHint', level: 1 },
    ]

    for (const command of steps) {
      const response = await app.inject({
        method: 'POST',
        url: `${url}/commands`,
        payload: command,
      })

      expect(response.statusCode).toBe(200)
      expect(dispatchResultSchema.parse(response.json())).toEqual(await local.dispatch(command))
    }

    const current = await app.inject({ method: 'GET', url })
    expect(visibleStateSchema.parse(current.json())).toEqual(await local.view())
    const check = await app.inject({ method: 'POST', url: `${url}/check` })
    expect(checkResultSchema.parse(check.json())).toEqual({ solved: true })

    const save = saveGameSchema.parse(
      (await app.inject({ method: 'GET', url: `${url}/save` })).json(),
    )

    expect(save.log).toEqual((await local.save()).log)
    const replayed = replay(scenario, save)
    expect(replayed.ok && isSolved(replayed.value, scenario.goals)).toBe(true)
  })

  it('does not reveal the hidden fault before the player finds it', async () => {
    const { app, url, firstBody } = await startGame()
    const bodies = [firstBody]

    for (const payload of [
      { type: 'runTerminal', deviceId: 'pc-02', input: 'ping 8.8.8.8' },
      { type: 'unplugCable', cableId: 'patch-5', end: 1 },
      { type: 'move', roomId: 'open-office' },
    ]) {
      bodies.push((await app.inject({ method: 'POST', url: `${url}/commands`, payload })).body)
    }

    bodies.push((await app.inject({ method: 'POST', url: `${url}/check` })).body)

    for (const body of bodies) {
      for (const secret of [
        'patch-5',
        'panel-01',
        'switch-01',
        'router-01',
        'goals',
        'concealed',
      ]) {
        expect(body).not.toContain(secret)
      }
    }
  })
})

describe('refused requests', () => {
  it.each([
    ['unknown scenario', 'POST', '/api/sessions', { scenarioId: 'nope' }, 404, 'unknownScenario'],
    ['malformed session request', 'POST', '/api/sessions', {}, 400, 'invalidRequest'],
    ['view of an unknown session', 'GET', '/api/sessions/nope', undefined, 404, 'unknownSession'],
    [
      'command to an unknown session',
      'POST',
      '/api/sessions/nope/commands',
      {},
      404,
      'unknownSession',
    ],
    [
      'check of an unknown session',
      'POST',
      '/api/sessions/nope/check',
      undefined,
      404,
      'unknownSession',
    ],
    [
      'save of an unknown session',
      'GET',
      '/api/sessions/nope/save',
      undefined,
      404,
      'unknownSession',
    ],
    ['unknown address', 'GET', '/api/nope', undefined, 404, 'notFound'],
  ] as const)('%s', async (_name, method, url, payload, status, error) => {
    const response = await newApp().inject({ method, url, payload })
    expect(response.statusCode).toBe(status)
    expect(response.json()).toEqual({ error })
  })

  it('a malformed command', async () => {
    const { app, url } = await startGame()

    const response = await app.inject({
      method: 'POST',
      url: `${url}/commands`,
      payload: { type: 'solve' },
    })

    expect([response.statusCode, response.json()]).toEqual([400, { error: 'invalidRequest' }])
  })

  it('a body that is not JSON', async () => {
    const headers = { 'content-type': 'application/json' }

    const response = await newApp().inject({
      method: 'POST',
      url: '/api/sessions',
      headers,
      payload: '{',
    })

    expect([response.statusCode, response.json()]).toEqual([400, { error: 'invalidRequest' }])
  })

  it('hides the details of an unexpected failure', async () => {
    const failing: SessionStore = {
      add: () => '',
      get: () => {
        throw new Error('secret detail')
      },
    }

    const response = await newApp(failing).inject({ method: 'GET', url: '/api/sessions/x' })
    expect([response.statusCode, response.json()]).toEqual([500, { error: 'internal' }])
  })
})
