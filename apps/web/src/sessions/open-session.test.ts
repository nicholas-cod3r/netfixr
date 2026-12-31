import { findTicket } from '@netfixr/content'
import { createLocalSession } from '@netfixr/engine'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openLocalSession, openRemoteSession } from './open-session.ts'

const { scenario } = findTicket('no-internet-secretariat')!
const reference = createLocalSession(scenario, 1)

describe('openLocalSession', () => {
  it('opens the scenario', async () =>
    expect(await (await openLocalSession(scenario.id)).view()).toEqual(await reference.view()))

  it('rejects an unknown scenario', async () => {
    await expect(openLocalSession('nope')).rejects.toThrow('Unknown scenario: nope')
  })
})

describe('openRemoteSession', () => {
  const answers = (...bodies: unknown[]) => {
    const fetchMock = vi.fn<typeof fetch>()

    for (const body of bodies) {
      fetchMock.mockResolvedValueOnce(Response.json(body))
    }

    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  afterEach(() => vi.unstubAllGlobals())

  it('talks to the server about its own session', async () => {
    const view = await reference.view()
    const save = await reference.save()
    const command = { type: 'move', roomId: 'server-room' } as const
    const fetchMock = answers({ sessionId: 's1', view }, view, { view }, { solved: false }, save)

    const session = await openRemoteSession(scenario.id)
    expect(await session.view()).toEqual(view)
    expect(await session.dispatch(command)).toEqual({ view })
    expect(await session.check()).toEqual({ solved: false })
    expect(await session.save()).toEqual(save)

    expect(fetchMock.mock.calls.map(([url, init]) => [init?.method, url, init?.body])).toEqual([
      ['POST', '/api/sessions', JSON.stringify({ scenarioId: scenario.id })],
      ['GET', '/api/sessions/s1', undefined],
      ['POST', '/api/sessions/s1/commands', JSON.stringify(command)],
      ['POST', '/api/sessions/s1/check', undefined],
      ['GET', '/api/sessions/s1/save', undefined],
    ])
  })

  it('fails when the server refuses', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
    await expect(openRemoteSession('nope')).rejects.toThrow('failed with status 404')
  })

  it('fails when the answer contains something unexpected', async () => {
    answers({ sessionId: 's1', view: await reference.view(), goals: [] })
    await expect(openRemoteSession(scenario.id)).rejects.toThrow()
  })
})
