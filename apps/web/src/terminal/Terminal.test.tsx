import type { TerminalEntry, VisibleTerminal } from '@netfixr/engine'
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { Terminal } from './Terminal.tsx'

const entry = (input: string): TerminalEntry => ({
  prompt: '$ ',
  input,
  output: ['done'],
  ...(input === 'clear' ? { clear: true } : {}),
})

const setupWith = (shown: Partial<VisibleTerminal>) => {
  const [onRun, onInterrupt, onExit] = [vi.fn(), vi.fn(), vi.fn()]

  const Owner = () => {
    const [input, setInput] = useState('')
    return (
      <Terminal
        shown={{ entries: [], prompt: '$ ', ...shown }}
        input={input}
        active
        t={messages.en}
        onInput={setInput}
        onRun={onRun}
        onInterrupt={onInterrupt}
        onExit={onExit}
      />
    )
  }

  render(<Owner />)
  return {
    onRun,
    onInterrupt,
    onExit,
    user: userEvent.setup(),
    line: () => screen.getByRole<HTMLInputElement>('textbox').value,
  }
}

const setup = (...history: string[]) => setupWith({ entries: history.map(entry) })

afterEach(cleanup)

describe('command history', () => {
  it('goes back with the up arrow and stops at the first command', async () => {
    const { user, line } = setup('first', 'second')
    const seen: string[] = []

    for (let step = 0; step < 3; step++) {
      await user.keyboard('{ArrowUp}')
      seen.push(line())
    }

    expect(seen).toEqual(['second', 'first', 'first'])
  })

  it('leaves out the empty lines', async () => {
    const { user, line } = setup('first', '', ' ', 'second', '')
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(line()).toBe('first')
    await user.keyboard('{ArrowDown}')
    expect(line()).toBe('second')
  })

  it('comes forward with the down arrow and ends in an empty line', async () => {
    const { user, line } = setup('first', 'second')
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}')
    expect(line()).toBe('second')
    await user.keyboard('{ArrowDown}')
    expect(line()).toBe('')
  })

  it('leaves the line alone when there is nothing to go to', async () => {
    const { user, line } = setup()
    await user.keyboard('ping{ArrowUp}{ArrowDown}')
    expect(line()).toBe('ping')
  })

  it('runs a recalled command after editing, then starts from the end again', async () => {
    const { user, line, onRun } = setup('ping 1', 'help')
    await user.keyboard('{ArrowUp}{ArrowUp}0{Enter}')
    expect(onRun.mock.calls).toEqual([['ping 10']])
    expect(line()).toBe('')
    await user.keyboard('{ArrowUp}')
    expect(line()).toBe('help')
  })
})

describe('the screen', () => {
  it('shows the commands with what they have printed', () => {
    setup('first', 'second')
    expect(screen.getByRole('log').textContent).toBe('$ first\ndone$ second\ndone')
  })

  it('tells the lines where only Enter was pressed from the commands', () => {
    setup('first', '', ' ')
    const lines = Array.from(screen.getByRole('log').children)
    expect(lines.map(({ className }) => className)).toEqual(['', 'blank', 'blank'])
  })

  it('is empty after it has been cleared, but the commands can still be recalled', async () => {
    const { user, line } = setup('first', 'clear')
    expect(screen.getByRole('log').textContent).toBe('')
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(line()).toBe('first')
    cleanup()
    setup('first', 'clear', 'second')
    expect(screen.getByRole('log').textContent).toBe('$ second\ndone')
  })
})

describe('the Tab key', () => {
  const files = { directory: '/home/user', paths: ['/', '/etc/', '/etc/hostname', '/etc/hosts'] }
  const offer = () => screen.queryByRole('status')?.textContent
  const field = () => screen.getByRole<HTMLInputElement>('textbox')

  it('completes commands, directories and files', async () => {
    const { user, line } = setupWith({ files })
    await user.keyboard('ca{Tab}/e{Tab}hostn{Tab}')
    expect(line()).toBe('cat /etc/hostname ')
    expect([document.activeElement, offer()]).toEqual([field(), undefined])
  })

  it('leaves alone what comes after the cursor', async () => {
    const { user, line } = setupWith({ files })
    await user.keyboard('na /etc')
    field().setSelectionRange(2, 2)
    await user.keyboard('{Tab}')
    expect([line(), field().selectionStart]).toEqual(['nano  /etc', 5])
  })

  it('shows the choices when it is pressed again, until the next command', async () => {
    const { user, line, onRun } = setupWith({ files })
    await user.keyboard('cat /etc/h{Tab}')
    expect([line(), offer()]).toEqual(['cat /etc/host', undefined])
    await user.keyboard('{Tab}')
    expect(offer()).toBe('$ cat /etc/host\nhostname  hosts')
    await user.keyboard('s{Enter}')
    expect([onRun.mock.calls, offer()]).toEqual([[['cat /etc/hosts']], undefined])
  })

  it('shows nothing when nothing fits, and does not leave the line', async () => {
    const { user } = setupWith({ files })
    await user.keyboard('foo{Tab}{Tab}')
    expect([offer(), document.activeElement]).toEqual([undefined, field()])
    await user.tab({ shift: true })
    expect(document.activeElement).not.toBe(field())
  })
})

describe('a command that is running', () => {
  const running = true
  const files = { directory: '/home/user', paths: [] }
  const entries = [entry('ping 1')]

  it.each([
    ['Windows', {}],
    ['Linux', { files }],
  ])('can be stopped with Ctrl+C on %s, and has no prompt', async (_name, system) => {
    const { user, line, onInterrupt } = setupWith({ ...system, entries, running })
    expect(screen.getAllByText('$', { exact: false })).toHaveLength(1)
    await user.keyboard('ab{Control>}c{/Control}')
    expect([onInterrupt.mock.calls.length, line()]).toEqual([1, ''])
  })

  it('goes on when something is copied', async () => {
    const { user, onInterrupt } = setupWith({ entries, running })
    await user.keyboard('ab')
    screen.getByRole<HTMLInputElement>('textbox').setSelectionRange(0, 2)
    await user.keyboard('{Control>}c{/Control}')
    expect(onInterrupt).not.toHaveBeenCalled()
  })

  it('neither loses what is typed meanwhile nor lets the player leave', async () => {
    const { user, line, onRun, onExit } = setupWith({ files, entries, running })
    await user.keyboard('{Control>}d{/Control}exit{Enter}')
    // The game refuses it, and tells how to stop the other one.
    expect([onRun.mock.calls, onExit.mock.calls, line()]).toEqual([[['exit']], [], 'exit'])
  })
})

describe('the scroll position', () => {
  const show = (...inputs: string[]) => (
    <Terminal
      shown={{ entries: inputs.map(entry), prompt: '$ ' }}
      input=""
      active
      t={messages.en}
      onInput={vi.fn()}
      onRun={vi.fn()}
      onInterrupt={vi.fn()}
      onExit={vi.fn()}
    />
  )

  it('follows the output, unless the player reads what is above', async () => {
    const { rerender } = render(show('a'))
    const output = screen.getByRole('log').parentElement!
    Object.defineProperty(output, 'scrollHeight', { value: 500 })
    Object.defineProperty(output, 'clientHeight', { value: 100 })
    rerender(show('a', 'b'))
    expect(output.scrollTop).toBe(500)
    fireEvent.scroll(output, { target: { scrollTop: 50 } })
    rerender(show('a', 'b', 'c'))
    expect(output.scrollTop).toBe(50)
    fireEvent.scroll(output, { target: { scrollTop: 400 } })
    rerender(show('a', 'b', 'c', 'd'))
    expect(output.scrollTop).toBe(500)
    fireEvent.scroll(output, { target: { scrollTop: 50 } })
    await userEvent.keyboard('{Enter}')
    rerender(show('a', 'b', 'c', 'd', 'e'))
    expect(output.scrollTop).toBe(500)
  })
})

describe('leaving', () => {
  it.each([
    ['exit', true, [], 1],
    ['exit', false, [], 1],
    [' EXIT ', false, [], 1],
    ['EXIT', true, [['EXIT']], 0],
  ] as const)('with "%s" (Linux: %s)', async (command, isLinux, commands, exits) => {
    const files = { directory: '/', paths: [] }
    const { user, onRun, onExit } = setupWith(isLinux ? { files } : {})
    await user.keyboard(`${command}{Enter}`)
    expect([onRun.mock.calls, onExit.mock.calls.length]).toEqual([commands, exits])
  })
})

describe('the Ctrl keys on Linux', () => {
  const files = { directory: '/home/user', paths: [] }
  const field = () => screen.getByRole<HTMLInputElement>('textbox')

  /** Types the line, puts the cursor somewhere and presses the key. */
  const press = async (line: string, cursor: number, letter: string) => {
    const result = setupWith({ files })

    if (line) {
      await result.user.keyboard(line)
    }

    field().setSelectionRange(cursor, cursor)
    await result.user.keyboard(`{Control>}${letter}{/Control}`)
    return { ...result, state: [result.line(), field().selectionStart] }
  }

  it.each([
    ['a', 'abcd', 0],
    ['c', '', 0],
    ['d', 'abd', 2],
    ['e', 'abcd', 4],
    ['k', 'ab', 2],
    ['u', 'cd', 0],
    ['r', 'abcd', 2],
  ])('%s turns "ab|cd" into "%s" with the cursor at %i', async (letter, line, cursor) => {
    const { state, onExit, onRun } = await press('abcd', 2, letter)
    expect(state).toEqual([line, cursor])
    expect([onExit.mock.calls, onRun.mock.calls]).toEqual([[], []])
  })

  it('leave the terminal, but only from an empty line', async () => {
    expect((await press('', 0, 'd')).onExit).toHaveBeenCalledOnce()
    cleanup()
    const { state, onExit } = await press('ab', 2, 'd')
    expect([state, onExit.mock.calls]).toEqual([['ab', 2], []])
  })

  it('clear the screen and keep what is being typed', async () => {
    const { onRun, line } = await press('ab', 2, 'l')
    expect([onRun.mock.calls, line()]).toEqual([[['clear']], 'ab'])
  })

  /** Whether the browser is left to do what it does with the key. */
  const isLeft = (key: string, change = {}): boolean => {
    const event = createEvent.keyDown(field(), { key, ctrlKey: true, ...change })
    fireEvent(field(), event)
    return !event.defaultPrevented
  }

  it('are kept from the browser, except for copying, pasting and zooming', async () => {
    const { user, line } = setupWith({ files })
    await user.keyboard('ab')

    expect(['d', 'l', 'r', 'v', 'x', 'z', '+', '0'].map((key) => isLeft(key))).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
    ])

    field().setSelectionRange(0, 2)
    expect([isLeft('c'), line()]).toEqual([true, 'ab'])
    field().setSelectionRange(2, 2)
    expect([isLeft('c'), line()]).toEqual([false, ''])
  })

  it('are not those characters that are written with AltGr', async () => {
    const { user, line } = setupWith({ files })
    await user.keyboard('ab')
    expect([isLeft('u', { altKey: true }), line()]).toEqual([true, 'ab'])
  })

  it('do nothing on Windows', () => {
    const { onExit } = setupWith({})
    expect([isLeft('d'), onExit.mock.calls]).toEqual([true, []])
  })
})
