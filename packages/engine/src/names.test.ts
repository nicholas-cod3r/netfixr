import { describe, expect, it } from 'vitest'
import { classifyAddress } from './address.ts'
import { createInitialState, type Device, type Scenario } from './model.ts'
import { resolve } from './names.ts'
import { at, office, patch, withCables, withDevice } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const lookUp = (name: string, scenario: Scenario = office) => {
  const state = createInitialState(scenario)
  return resolve(state, findDevice(state, 'pc-a') as Device, name)
}

/** The office with these DNS servers on pc-a. */
const asking = (...dns: string[]): Scenario =>
  withDevice(office, 'pc-a', {
    network: { ip: '192.168.1.10', prefix: 24, gateway: '192.168.1.1', dns },
  })

const site = 'www.example.com'

describe('resolve', () => {
  it('finds the same public address for a name every time', () => {
    const found = lookUp(site)
    expect(found.type === 'found' && classifyAddress(found.address)).toBe('public')
    expect(lookUp('WWW.Example.com.')).toEqual(found)
    expect(lookUp('example.org')).not.toEqual(found)
  })

  it.each(['printer', 'printer.local', 'a..com', '-a.com', 'a b.com', '1.2.3', '.', ''])(
    'learns from the server that there is no "%s"',
    (name) => expect(lookUp(name)).toEqual({ type: 'notFound' }),
  )

  it('needs no server for an address and for the computer itself', () => {
    const alone = asking()
    expect(lookUp('0.0.0.10', alone)).toEqual({ type: 'found', address: 10 })
    expect(lookUp('LocalHost', alone)).toEqual({ type: 'found', address: 127 * 2 ** 24 + 1 })
  })

  it.each([
    ['no server', []],
    ['a server that does not exist', ['192.168.1.99']],
    ['a computer that is not a server', ['192.168.1.20']],
    ['itself', ['127.0.0.1']],
    ['its own address', ['192.168.1.10']],
    ['an address on the internet that is not a server', ['203.0.113.7']],
  ])('gets no answer from %s', (_name, dns) =>
    expect(lookUp(site, asking(...dns))).toEqual({ type: 'noAnswer' }),
  )

  it('asks the next server when the first one does not answer', () => {
    expect(lookUp(site, asking('192.168.1.99', '9.9.9.9'))).toEqual(lookUp(site))
    expect(lookUp('printer', asking('192.168.1.99', '9.9.9.9'))).toEqual({ type: 'notFound' })
  })

  it('needs a working connection and network settings', () => {
    const unplugged = withCables(office, patch('c-pc', 'office', at('pc-a', 'lan'), null))
    expect(lookUp(site, unplugged)).toEqual({ type: 'noAnswer' })
    const blank = withDevice(office, 'pc-a', { network: undefined })
    expect(lookUp(site, blank)).toEqual({ type: 'noAnswer' })
  })
})
