import { locales, type Locale } from '@netfixr/content'
import { describe, expect, it } from 'vitest'
import en from './en.json' with { type: 'json' }
import hu from './hu.json' with { type: 'json' }
import { messages, pickLocale } from './messages.ts'

const files: Readonly<Record<Locale, object>> = { en, hu }

/** Every text of a language file by its path, such as `cable.power`. */
const flatten = (texts: object, prefix = ''): [string, string][] =>
  Object.entries(texts).flatMap(([key, value]: [string, string | object]) =>
    typeof value === 'string'
      ? [[prefix + key, value] satisfies [string, string]]
      : flatten(value, `${prefix}${key}.`),
  )

const placeholders = (text: string): string[] => (text.match(/\{.*?\}/g) ?? []).sort()

describe.each(locales)('language file %s', (locale) => {
  const texts = flatten(files[locale])

  it('has the same texts as the English one, with the same placeholders', () => {
    const outline = (entries: [string, string][]) =>
      Object.fromEntries(entries.map(([path, text]) => [path, placeholders(text)]))

    expect(outline(texts)).toEqual(outline(flatten(en)))
  })

  it('has no empty text and no stray brace', () => {
    for (const [path, text] of texts) {
      expect(text.trim(), path).not.toBe('')
      expect(text.replace(/\{\w+\}/g, ''), path).not.toMatch(/[{}]/)
    }
  })
})

describe('pickLocale', () => {
  it.each([
    [['hu-HU', 'en-US'], 'hu'],
    [['de-DE', 'HU'], 'hu'],
    [['en-GB', 'hu'], 'en'],
    [['de-DE'], 'en'],
    [[], 'en'],
  ])('%j gives %s', (preferred, expected) => expect(pickLocale(preferred)).toBe(expected))

  it.each(locales)('knows %s', (locale) => expect(pickLocale([locale])).toBe(locale))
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
    const names = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => [
      t.cable('patch', n),
      t.cable('power', n),
      t.cable('cord', n),
    ])

    expect(new Set(names).size).toBe(24)
    expect(names.join()).not.toContain('undefined')
    // There are only so many colours.
    expect(t.cable('patch', 8)).toBe(t.cable('patch', 0))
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

  it('name the room that a tool is brought from, and the one of a ticket', () => {
    expect(t.bringHere('Attic')).toContain('Attic')
    expect(t.ticketPlace('Attic')).toContain('Attic')
  })

  it('list the lamps of a tester that light up', () => {
    const none = Array<boolean>(8).fill(false)
    expect(t.lamps('MASTER', none.with(1, true).with(7, true))).toMatch(/MASTER.*: 2, 8$/)
    expect(t.lamps('MASTER', none)).not.toMatch(/\d|: $/)
  })

  it('list the lamps that have names', () => {
    expect(t.namedLamps('ISP-01', ['POWER', 'LOS'])).toMatch(/ISP-01.*: POWER, LOS$/)
    expect(t.namedLamps('ISP-01', [])).toBe(t.lamps('ISP-01', []))
  })

  it('tell a loose cable end from a plugged one', () => {
    expect(t.cableEnd('c', 'end 1', 'port X')).toMatch(/^C, end 1: port X$/)
    expect(t.cableEnd('c', 'end 1', null)).not.toContain('null')
  })

  it('leave no placeholder unfilled', () => {
    const lamps = Array<boolean>(8).fill(false)

    const texts = [
      t.level(1),
      ...(['patch', 'fibre', 'power', 'cord'] as const).map((kind) => t.cable(kind, 0)),
      ...(['rj45', 'sc', 'schuko', 'c13', 'inlet'] as const).map((fits) => t.end(fits, 1)),
      t.selectedCable('c'),
      t.openTerminal('d'),
      ...(['on', 'off', 'battery', null] as const).map((light) => t.powerButton('d', light)),
      ...(['on', 'off'] as const).map((light) => t.rockerSwitch('d', light)),
      t.cableEnd('c', 'e', 'p'),
      t.cableEnd('c', 'e', null),
      ...(['inlet', 'captive', 'schuko', 'c13', 'rj45', 'sc'] as const).flatMap((connector) =>
        (['idle', 'off', null] as const).map((led) => t.port('d', { label: '1', connector, led })),
      ),
      t.bringHere('r'),
      t.ticketPlace('r'),
      t.lamps('m', lamps),
      t.lamps('m', lamps.with(0, true)),
    ]

    for (const text of texts) {
      expect(text).not.toMatch(/[{}]|undefined/)
    }
  })
})
