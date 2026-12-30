import { locales } from '@netfixr/content'
import { describe, expect, it } from 'vitest'
import { messages, pickLocale } from './messages.ts'

describe('pickLocale', () => {
  it.each([
    [['hu-HU', 'en-US'], 'hu'],
    [['de-DE', 'HU'], 'hu'],
    [['en-GB', 'hu'], 'en'],
    [['de-DE'], 'en'],
    [[], 'en'],
  ])('%j gives %s', (preferred, expected) => expect(pickLocale(preferred)).toBe(expected))
})

describe.each(locales)('messages in %s', (locale) => {
  const t = messages[locale]

  it('describe a port with and without a link light', () => {
    const texts = (['idle', 'off', null] as const).map((led) =>
      t.port('SW', { label: '1', connector: 'rj45', led }),
    )

    expect(new Set(texts).size).toBe(3)

    for (const text of texts) {
      expect(text).toContain('SW')
    }
  })

  it('tell the connectors apart', () => {
    const texts = (['rj45', 'inlet', 'captive', 'schuko'] as const).map((connector) =>
      t.port('X', { label: '1', connector, led: null }),
    )

    expect(new Set(texts).size).toBe(4)
  })

  it('tell the state of a power button', () => {
    const texts = (['on', 'off', 'battery'] as const).map((light) => t.powerButton('PC-01', light))
    expect(new Set(texts).size).toBe(3)
    expect(texts[0]).toContain('PC-01')
  })

  it('tell the state of a rocker switch', () => {
    const texts = (['on', 'off'] as const).map((light) => t.rockerSwitch('IT-015', light))
    expect(new Set(texts).size).toBe(2)
    expect(texts[0]).toContain('IT-015')
  })

  it('name cables of one room differently', () => {
    const names = [0, 1, 2, 3, 4].flatMap((n) => [
      t.cable('patch', n),
      t.cable('power', n),
      t.cable('cord', n),
    ])

    expect(new Set(names).size).toBe(15)
    expect(names.join()).not.toContain('undefined')
    // There are only so many colours.
    expect(t.cable('patch', 5)).toBe(t.cable('patch', 0))
  })

  it('name the ends of cables', () => {
    const ends = [
      t.end('rj45', 1),
      t.end('rj45', 2),
      t.end('schuko', 1),
      t.end('c13', 1),
      t.end('inlet', 2),
    ]

    expect(new Set(ends).size).toBe(5)
  })

  it('name the level, the selected cable and the computer to use', () => {
    expect(t.level(2)).toContain('2')
    expect(t.selectedCable('blue')).toContain('blue')
    expect(t.openTerminal('PC-01')).toContain('PC-01')
  })

  it('name the room that a tool is brought from', () => {
    expect(t.bringHere('Attic')).toContain('Attic')
  })

  it('list the lamps of a tester that light up', () => {
    const none = Array<boolean>(8).fill(false)
    expect(t.lamps('MASTER', none.with(1, true).with(7, true))).toMatch(/MASTER.*: 2, 8$/)
    expect(t.lamps('MASTER', none)).not.toMatch(/\d|: $/)
  })

  it('tell a loose cable end from a plugged one', () => {
    expect(t.cableEnd('c', 'end 1', 'port X')).toMatch(/^C, end 1: port X$/)
    expect(t.cableEnd('c', 'end 1', null)).not.toContain('null')
  })
})
