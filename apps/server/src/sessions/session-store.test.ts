import { createLocalSession } from '@netfixr/engine'
import { findTicket } from '@netfixr/content'
import { describe, expect, it } from 'vitest'
import { createMemorySessionStore } from './session-store.ts'

const newSession = () => createLocalSession(findTicket('no-internet-secretariat')!.scenario, 1)

describe('memory session store', () => {
  it('returns the stored session under its own id', () => {
    const store = createMemorySessionStore(5)
    const [first, second] = [newSession(), newSession()]
    const [firstId, secondId] = [store.add(first), store.add(second)]
    expect(firstId).not.toBe(secondId)
    expect(store.get(firstId)).toBe(first)
    expect(store.get(secondId)).toBe(second)
  })

  it('knows nothing about other ids', () =>
    expect(createMemorySessionStore(5).get('nope')).toBeUndefined())

  it('drops the oldest session when full', () => {
    const store = createMemorySessionStore(2)
    const ids = [newSession(), newSession(), newSession()].map((session) => store.add(session))
    expect(ids.map((id) => store.get(id) !== undefined)).toEqual([false, true, true])
  })
})
