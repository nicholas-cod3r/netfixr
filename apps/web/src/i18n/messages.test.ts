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
    const texts = [t.port('SW', '1', 'idle'), t.port('SW', '1', 'off'), t.port('SW', '1', null)]
    expect(new Set(texts).size).toBe(3)

    for (const text of texts) {
      expect(text).toContain('SW')
    }
  })

  it('name the selected cable and the computer to use', () => {
    expect(t.selectedCable('patch-1')).toContain('patch-1')
    expect(t.openTerminal('PC-01')).toContain('PC-01')
  })

  it('tell a loose cable end from a plugged one', () => {
    expect(t.cableEnd('c', 1, 'port X')).toContain('port X')
    expect(t.cableEnd('c', 1, null)).not.toContain('null')
  })
})
