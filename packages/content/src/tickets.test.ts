import { readFileSync } from 'node:fs'
import { apply, createInitialState, isSolved, type Command } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { findScenario, findTicket, idleScenario, locales, office, tickets } from './index.ts'

/** Every ticket is checked here automatically; a new one needs no test of its own. */
describe.each(tickets.map((ticket) => [ticket.scenario.id, ticket] as const))(
  'ticket %s',
  (id, { roomId, scenario }) => {
    const solutions = JSON.parse(
      readFileSync(new URL(`../tickets/${id}/solutions.json`, import.meta.url), 'utf8'),
    ) as Record<string, Command[]>

    it('has nothing wrong with it but what its data file changes', () => {
      const { cables, devices } = idleScenario
      const healthy = createInitialState({ ...scenario, cables, devices })
      expect(isSolved(healthy, scenario.goals)).toBe(true)
    })

    it('is broken at the start', () =>
      expect(isSolved(createInitialState(scenario), scenario.goals)).toBe(false))

    it.each(Object.entries(solutions))(
      'is fixed by "%s", and not a step earlier',
      (_name, solution) => {
        let state = createInitialState(scenario)

        solution.forEach((command, index) => {
          const result = apply(state, command)

          if (!result.ok) {
            throw new Error(`step ${index}: ${result.error}`)
          }

          state = result.value
          expect(isSolved(state, scenario.goals)).toBe(index === solution.length - 1)
        })
      },
    )

    it('comes from another room than that of the player', () => {
      expect(roomId).not.toBe(office.home.roomId)
      expect(scenario.startRoomId).toBe(office.home.roomId)
    })
  },
)

describe('the office', () => {
  it.each(locales)('has a name for every room in %s', (locale) =>
    expect(Object.keys(office.roomNames[locale]).sort()).toEqual(
      idleScenario.rooms.map((room) => room.id).sort(),
    ),
  )
})

describe('findScenario', () => {
  it('finds that of a ticket, and the one without a ticket', () => {
    expect(findScenario(tickets[0]!.scenario.id)).toBe(tickets[0]!.scenario)
    expect(findScenario(idleScenario.id)).toBe(idleScenario)
    expect(tickets.map((ticket) => ticket.scenario.id)).not.toContain(idleScenario.id)
  })

  it('finds nothing for an unknown id', () => expect(findScenario('nope')).toBeUndefined())
})

describe('findTicket', () => {
  it('finds a ticket by scenario id', () =>
    expect(findTicket('no-internet-secretariat')?.scenario.id).toBe('no-internet-secretariat'))

  it('finds nothing for an unknown id', () => expect(findTicket('nope')).toBeUndefined())
})
