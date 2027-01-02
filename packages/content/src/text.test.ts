import type { Device, Scenario } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { buildText, readRoomNames } from './text.ts'

const pc: Device = { id: 'pc-1', kind: 'workstation', roomId: 'a', label: 'PC-ONE', ports: [] }

const scenario: Scenario = {
  id: 'test',
  version: 1,
  officeVersion: 1,
  startRoomId: 'a',
  rooms: [{ id: 'a' }],
  devices: [pc],
  cables: [],
  goals: [],
  hints: [
    { id: 'hasLink:pc-1', until: [{ type: 'hasLink', deviceId: 'pc-1' }] },
    { id: 'own', until: [{ type: 'isRunning', deviceId: 'pc-1' }] },
  ],
}

const office = {
  rooms: { a: { name: 'Kitchen', in: 'in the kitchen' } },
  hints: {
    hasLink: ['{device} has no link.', 'Look {a.in}.'],
    solved: ['Everything works {a.in}.'],
  },
}

const ticket = {
  title: 'No coffee {a.in}',
  description: '"Hello! {a.in} {pc-1} does not work."',
  briefing: 'Turn it on.',
  hints: { own: ['Press the button.'] },
}

const build = (change: object = {}, changedScenario: Partial<Scenario> = {}) =>
  buildText({ ...scenario, ...changedScenario }, 'en', office, { ...ticket, ...change })

/** What becomes of a text that may contain references. */
const fill = (briefing: string) => build({ briefing }).briefing

describe('buildText', () => {
  it('puts the names into their places, and the tips of the office beside those of the ticket', () =>
    expect(build()).toEqual({
      title: 'No coffee in the kitchen',
      description: '"Hello! In the kitchen PC-ONE does not work."',
      briefing: 'Turn it on.',
      hints: {
        'hasLink:pc-1': ['PC-ONE has no link.', 'Look in the kitchen.'],
        own: ['Press the button.'],
        solved: ['Everything works in the kitchen.'],
      },
    }))

  it('lists the tips in the order of the steps', () =>
    expect(Object.keys(build().hints)).toEqual(['hasLink:pc-1', 'own', 'solved']))

  it.each([
    ['{a.in} it is', 'In the kitchen it is'],
    ['„{a.in} it is', '„In the kitchen it is'],
    ['Is it? {a.in} it is', 'Is it? In the kitchen it is'],
    ['He said “no.” {a.in} it is', 'He said “no.” In the kitchen it is'],
    ['It is, {a.in}', 'It is, in the kitchen'],
    ['It is “{a.in}”', 'It is “in the kitchen”'],
    ['The {a.name}', 'The Kitchen'],
  ])('starts a sentence with a capital letter: %s', (text, filled) =>
    expect(fill(text)).toBe(filled),
  )

  it.each(['b.in', 'a.to', 'a', 'pc-2', 'device', ''])('does not know {%s}', (reference) =>
    expect(() => fill(`See {${reference}}`)).toThrow(`test (en): unknown name {${reference}}`),
  )

  it('reports a tip without a text', () => {
    expect(() => build({ hints: {} })).toThrow('no text for the hint own')

    const hints: Scenario['hints'] = [
      { id: 'isSound:c-1', until: [{ type: 'isSound', cableId: 'c-1' }] },
    ]

    expect(() => build({ hints: {} }, { hints })).toThrow('no text for the hint isSound:c-1')
  })

  it('reports a text without a tip', () =>
    expect(() => build({ hints: { ...ticket.hints, old: ['Do it.'] } })).toThrow(
      'text for the unknown hint old',
    ))

  it.each([[[]], [['1', '2', '3']], [['']]])('rejects %j as the levels of a tip', (own) =>
    expect(() => build({ hints: { own } })).toThrow('hints'),
  )
})

describe('readRoomNames', () => {
  it('leaves out the other forms', () => expect(readRoomNames(office)).toEqual({ a: 'Kitchen' }))
})
