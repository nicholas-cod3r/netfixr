import { describe, expect, it } from 'vitest'
import { macOf, parseMac } from './mac.ts'
import { office, printer } from './test-support/scenario.ts'

describe('parseMac', () => {
  it.each(['02:4C:9A:31:5E:07', ' 02-4c-9a-31-5e-07 ', '024c9a315e07'])('reads "%s"', (text) =>
    expect(parseMac(text)).toBe('02:4C:9A:31:5E:07'),
  )

  it.each(['', '02:4C:9A:31:5E', '02:4C:9A:31:5E:07:11', '02:4C:9A:31:5E:0G', '02::4C9A315E07'])(
    'refuses "%s"',
    (text) => expect(parseMac(text)).toBeNull(),
  )
})

it('macOf is empty for what has none', () => {
  const socket = office.devices.find(({ kind }) => kind === 'wallSocket')!
  expect([macOf(printer), macOf(socket)]).toEqual(['02:00:00:00:00:30', ''])
})
