import { readFileSync } from 'node:fs'
import { apply, createInitialState, isSolved, type Command } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { findTicket, locales, tickets } from './index.ts'
import { officeSchema } from './schema.ts'

const { cables, devices } = officeSchema.parse(
  JSON.parse(readFileSync(new URL('../offices/small-office/office.json', import.meta.url), 'utf8')),
)

/** Every ticket is checked here automatically; a new one needs no test of its own. */
describe.each(tickets.map((ticket) => [ticket.scenario.id, ticket] as const))(
  'ticket %s',
  (id, { scenario, text }) => {
    const solutions = JSON.parse(
      readFileSync(new URL(`../tickets/${id}/solutions.json`, import.meta.url), 'utf8'),
    ) as Record<string, Command[]>

    it('has nothing wrong with it but what its data file changes', () => {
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

    it.each(locales)('names every room in %s', (locale) =>
      expect(Object.keys(text[locale].rooms).sort()).toEqual(
        scenario.rooms.map((room) => room.id).sort(),
      ),
    )
  },
)

describe('findTicket', () => {
  it('finds a ticket by scenario id', () =>
    expect(findTicket('no-internet-secretariat')?.scenario.id).toBe('no-internet-secretariat'))

  it('finds nothing for an unknown id', () => expect(findTicket('nope')).toBeUndefined())
})
