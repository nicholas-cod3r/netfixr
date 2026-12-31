import { describe, expect, it } from 'vitest'
import { complete } from './completion.ts'
import { createInitialState, type GameState } from './model.ts'
import { observe } from './observe.ts'
import { execute } from './terminal.ts'
import { office, withDevice } from './test-support/scenario.ts'

const start: GameState = {
  ...createInitialState(withDevice(office, 'pc-a', { system: 'linux' })),
  files: { 'pc-a': { '/home/user/notes': '', '/home/user/notebook': '' } },
}

/** The terminal of the computer, after a command if there is one. */
const terminalAfter = (input?: string, state = start) => {
  const after = input ? execute(state, state.devices[0]!, input) : state
  return observe(after).devices[0]!.desktop!.terminal
}

const press = (line: string, before?: string) => complete(terminalAfter(before), line)

describe('complete', () => {
  it.each([
    ['who', 'whoami '],
    ['  who', '  whoami '],
    ['pwd', 'pwd '],
    ['sudo na', 'sudo nano '],
    ['sudo  sudo na', 'sudo  sudo nano '],
    ['ip a', 'ip address '],
    ['sudo ip r', 'sudo ip route '],
    ['sudo ip address a', 'sudo ip address add '],
    ['ip route s', 'ip route show '],
    ['sudo ip address add 10.0.0.1/8 dev ', 'sudo ip address add 10.0.0.1/8 dev eth0 '],
    ['cat /etc/re', 'cat /etc/resolv.conf '],
    ['cat /etc/hostname /etc/re', 'cat /etc/hostname /etc/resolv.conf '],
    ['sudo nano /etc/h', 'sudo nano /etc/hostname '],
    ['ls /e', 'ls /etc/'],
    ['cd /home/', 'cd /home/user/'],
    ['cat ~/noteb', 'cat ~/notebook '],
    ['cat ../../etc/r', 'cat ../../etc/resolv.conf '],
    ['cd ..', 'cd ../'],
    ['cd ../..', 'cd ../../'],
    ['cd ~', 'cd ~/'],
  ])('goes on from "%s" to "%s"', (line, expected) =>
    expect(press(line)).toEqual({ line: expected, choices: [] }),
  )

  it('starts from where the player is', () =>
    expect(press('cat r', 'cd /etc').line).toBe('cat resolv.conf '))

  it('goes as far as it is certain, and offers the rest', () => {
    expect(press('cat n')).toEqual({ line: 'cat note', choices: ['notebook', 'notes'] })
    expect(press('cat note')).toEqual({ line: 'cat note', choices: ['notebook', 'notes'] })
    expect(press('n')).toEqual({ line: 'n', choices: ['nano', 'nslookup'] })
    expect(press('ls /')).toEqual({ line: 'ls /', choices: ['etc/', 'home/'] })
    expect(press('ip ').choices).toEqual(['address', 'route'])
  })

  it('offers every command on an empty line, but only programs after sudo', () => {
    expect(press('').choices).toEqual(expect.arrayContaining(['cat', 'cd', 'help']))
    const programs = press('sudo ').choices
    expect(programs).toContain('cat')
    expect(programs).not.toContain('cd')
    expect(press('sudo cd')).toEqual({ line: 'sudo cd', choices: [] })
  })

  it.each([
    'foo',
    'cat x',
    'cat /nothing/a',
    'cat Notes',
    // A file is no place to go to.
    'cd /etc/h',
    'ping /e',
    'ip a s',
  ])('leaves "%s" alone', (line) => expect(press(line)).toEqual({ line, choices: [] }))

  it('does nothing on Windows, where there are no files', () => {
    const windows = createInitialState(office)
    expect(complete(terminalAfter(undefined, windows), 'pi')).toEqual({ line: 'pi', choices: [] })
  })
})
