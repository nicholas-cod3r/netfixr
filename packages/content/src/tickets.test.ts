import { readFileSync } from 'node:fs'
import {
  apply,
  createInitialState,
  isMet,
  isSolved,
  observe,
  SOLVED,
  type Command,
  type GameState,
} from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import {
  findScenario,
  findTicket,
  idleScenario,
  locales,
  office,
  tickets,
  type Locale,
} from './index.ts'

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const run = (state: GameState, command: Command): GameState => {
  const result = apply(state, command)

  if (!result.ok) {
    throw new Error(`${command.type}: ${result.error}`)
  }

  return result.value
}

interface Texts {
  readonly hints: Readonly<Record<string, readonly string[]>>
}

const readOffice = (locale: Locale): string => read(`offices/small-office/${locale}.json`)

/**
 * The names that are written out, although they may change. In some languages the end of a room name
 * changes with the sentence, so the last letter does not count. What is written on a wall socket is the
 * mark of its lines, which may be written out.
 */
const findNames = (file: string, locale: Locale): readonly string[] => {
  const text = file.replace(/\{[^{}"]*\}/g, '')

  const { rooms } = JSON.parse(readOffice(locale)) as {
    readonly rooms: Readonly<Record<string, Readonly<Record<string, string>>>>
  }

  const roomNames = Object.values(rooms)
    .flatMap((forms) => Object.values(forms))
    .map((name) => name.slice(0, -1))

  const labels = idleScenario.devices
    .filter(({ kind }) => kind !== 'wallSocket')
    .map(({ label }) => label)

  return [
    ...roomNames.filter((name) => text.toLowerCase().includes(name.toLowerCase())),
    ...labels.filter((label) => new RegExp(`\\b${label}\\b`).test(text)),
  ]
}

/** What the player would be told to do in each state. */
const findHint = (state: GameState): string | undefined =>
  observe(run(state, { type: 'askHint', level: 1 })).hint?.stepId

/** Every ticket is checked here automatically; a new one needs no test of its own. */
describe.each(tickets.map((ticket) => [ticket.scenario.id, ticket] as const))(
  'ticket %s',
  (id, { roomId, scenario, text }) => {
    const solutions = JSON.parse(read(`tickets/${id}/solutions.json`)) as Record<string, Command[]>

    /** The office before the solution, and after each of its commands. */
    const play = (solution: readonly Command[]): readonly GameState[] =>
      solution.reduce(
        (states, command) => [...states, run(states.at(-1)!, command)],
        [createInitialState(scenario)],
      )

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
        const solved = play(solution).map((state) => isSolved(state, scenario.goals))
        expect(solved).toEqual(solved.map((_, index) => index === solution.length))
      },
    )

    it.each(Object.entries(solutions))(
      'never tells the player to do something that "%s" does without',
      (_name, solution) => {
        const states = play(solution)
        const shown = states.map(findHint)
        expect(shown.indexOf(SOLVED)).toBe(solution.length)

        const undone = scenario.hints
          .filter(({ until }) => !until.some((condition) => isMet(states.at(-1)!, condition)))
          .map((step) => step.id)

        expect(shown.filter((stepId) => stepId && undone.includes(stepId))).toEqual([])
      },
    )

    it('has a solution for each of its own tips, in which the player needs it', () => {
      const shown = new Set(Object.values(solutions).flatMap(play).map(findHint))
      const own = Object.keys((JSON.parse(read(`tickets/${id}/en.json`)) as Texts).hints)
      expect(own.filter((stepId) => !shown.has(stepId))).toEqual([])
    })

    it('has as many levels in every tip in each language', () => {
      const [first, ...others] = locales.map((locale) =>
        Object.entries(text[locale].hints).map(([stepId, levels]) => [stepId, levels.length]),
      )

      for (const other of others) {
        expect(other).toEqual(first)
      }
    })

    it.each(locales)('only refers to rooms and devices in %s', (locale) =>
      expect(findNames(read(`tickets/${id}/${locale}.json`), locale)).toEqual([]),
    )

    it('comes from another room than that of the player', () => {
      expect(roomId).not.toBe(office.home.roomId)
      expect(scenario.startRoomId).toBe(office.home.roomId)
    })
  },
)

describe('the office', () => {
  it.each(locales)('only refers to rooms and devices in its tips in %s', (locale) => {
    const { hints } = JSON.parse(readOffice(locale)) as Texts
    expect(findNames(JSON.stringify(hints), locale)).toEqual([])
  })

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
