import { describe, expect, it } from 'vitest'
import { canWrite, findPath, listDirectory, listPaths, readDnsServers, readFile } from './files.ts'
import { createInitialState, type Device } from './model.ts'
import { office } from './test-support/scenario.ts'

const state = createInitialState(office)
const pc = office.devices[0] as Device

describe('the files of a computer', () => {
  it('are replaced and added by those that the player has saved', () => {
    const saved = {
      ...state,
      files: { 'pc-a': { '/etc/hostname': 'new', '/home/user/notes': 'a' } },
    }

    expect(readFile(state, pc, '/etc/hostname')).toBe('pc-a\n')
    expect(readFile(saved, pc, '/etc/hostname')).toBe('new')
    expect(readFile(state, pc, '/home/user/notes')).toBeUndefined()
    expect(readFile(saved, pc, '/home/user/notes')).toBe('a')
    expect(listDirectory(saved, pc, '/home/user')).toEqual(['notes'])
    expect(listDirectory(saved, pc, '/')).toEqual(['etc', 'home'])

    expect(listPaths(saved, pc)).toEqual([
      '/',
      '/etc/',
      '/etc/hostname',
      '/etc/resolv.conf',
      '/home/',
      '/home/user/',
      '/home/user/notes',
    ])
  })

  it('name no server when none is set', () =>
    expect(readFile(state, { ...pc, network: undefined }, '/etc/resolv.conf')).not.toContain(
      'nameserver ',
    ))
})

describe('findPath', () => {
  it.each([
    ['notes', '/home/user/notes'],
    ['/etc/hostname', '/etc/hostname'],
    ['~', '/home/user'],
    ['~/a', '/home/user/a'],
    ['~a', '/home/user/~a'],
    ['..', '/home'],
    ['../../../../etc/', '/etc'],
    ['./a//b/../c', '/home/user/a/c'],
    ['/', '/'],
  ])('reads "%s" as %s', (typed, path) => expect(findPath('/home/user', typed)).toBe(path))
})

describe('canWrite', () => {
  it('needs the administrator outside of the home of the user', () => {
    expect(canWrite('/home/user/notes', false)).toBe(true)
    expect(canWrite('/etc/hostname', false)).toBe(false)
    expect(canWrite('/etc/hostname', true)).toBe(true)
  })
})

describe('readDnsServers', () => {
  it('ignores everything else in the file', () => {
    const text = [
      '# nameserver 1.1.1.1',
      'nameserver 192.168.1.1',
      ' nameserver 1.1.1.1',
      'nameserver\t8.8.8.8 # the second one',
      'nameserver',
      'nameserver router',
      'nameserver 192.168.1',
      'nameserver=1.1.1.1',
      'Nameserver 1.1.1.1',
      'search example.com',
    ].join('\n')

    expect(readDnsServers(text)).toEqual(['192.168.1.1', '8.8.8.8'])
  })

  it('takes three at most', () =>
    expect(
      readDnsServers(
        ['1.1.1.1', '2.2.2.2', '3.3.3.3', '4.4.4.4'].map((ip) => `nameserver ${ip}`).join('\n'),
      ),
    ).toEqual(['1.1.1.1', '2.2.2.2', '3.3.3.3']))
})
