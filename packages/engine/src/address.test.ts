import { describe, expect, it } from 'vitest'
import {
  classifyAddress,
  formatIp,
  formatMask,
  isHostAddress,
  parseIp,
  parseMask,
  sameSubnet,
} from './address.ts'

const ip = (text: string): number => parseIp(text) as number

describe('parseIp', () => {
  it.each([
    ['0.0.0.0', 0],
    ['192.168.1.1', 3232235777],
    ['255.255.255.255', 4294967295],
  ])('reads %s', (text, value) => expect(parseIp(text)).toBe(value))

  it.each(['', '1.2.3', '1.2.3.4.5', '1.2.3.256', '1.2.3.', '1.2.3.x', '1.2.3.-4', '1.2.3.0004'])(
    'rejects "%s"',
    (text) => expect(parseIp(text)).toBeNull(),
  )
})

describe('sameSubnet', () => {
  it.each([
    ['192.168.1.10', '192.168.1.200', 24, true],
    ['192.168.1.10', '192.168.2.10', 24, false],
    ['192.168.1.10', '192.168.2.10', 16, true],
    ['192.168.1.127', '192.168.1.128', 25, false],
    ['10.0.0.1', '10.0.0.1', 32, true],
    ['10.0.0.1', '10.0.0.2', 32, false],
    ['10.0.0.1', '200.0.0.2', 0, true],
  ])('%s and %s with /%i: %s', (a, b, prefix, expected) =>
    expect(sameSubnet(ip(a), ip(b), prefix)).toBe(expected),
  )
})

describe('classifyAddress', () => {
  it.each([
    ['127.0.0.1', 'loopback'],
    ['0.0.0.0', 'unusable'],
    ['224.0.0.1', 'unusable'],
    ['255.255.255.255', 'unusable'],
    ['10.1.2.3', 'private'],
    ['172.16.0.1', 'private'],
    ['172.31.255.255', 'private'],
    ['192.168.0.1', 'private'],
    ['169.254.10.10', 'private'],
    ['172.32.0.1', 'public'],
    ['8.8.8.8', 'public'],
    ['223.255.255.255', 'public'],
  ])('%s is %s', (text, expected) => expect(classifyAddress(ip(text))).toBe(expected))
})

describe('formatIp', () => {
  it.each(['0.0.0.0', '192.168.1.20', '255.255.255.255'])('writes %s', (text) =>
    expect(formatIp(ip(text))).toBe(text),
  )
})

describe('subnet masks', () => {
  it.each([
    [1, '128.0.0.0'],
    [8, '255.0.0.0'],
    [24, '255.255.255.0'],
    [26, '255.255.255.192'],
    [32, '255.255.255.255'],
  ])('/%i is %s', (prefix, mask) => {
    expect(formatMask(prefix)).toBe(mask)
    expect(parseMask(mask)).toBe(prefix)
  })

  it.each(['', '24', '0.0.0.0', '255.0.255.0', '0.0.0.255', '192.168.1.1'])(
    'rejects "%s"',
    (text) => expect(parseMask(text)).toBeNull(),
  )
})

describe('isHostAddress', () => {
  it.each([
    ['192.168.1.1', 24, true],
    ['192.168.1.254', 24, true],
    ['192.168.1.0', 24, false],
    ['192.168.1.255', 24, false],
    ['192.168.1.255', 16, true],
    ['192.168.1.64', 26, false],
    ['192.168.1.1', 32, false],
  ])('%s with /%i: %s', (text, prefix, expected) =>
    expect(isHostAddress(ip(text), prefix)).toBe(expected),
  )
})
