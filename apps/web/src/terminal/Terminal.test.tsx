import type { TerminalEntry } from '@netfixr/engine'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { Terminal } from './Terminal.tsx'

const entry = (input: string): TerminalEntry => ({ input, result: { type: 'help' } })

const setup = (...history: string[]) => {
  const onRun = vi.fn()

  const Owner = () => {
    const [input, setInput] = useState('')
    return (
      <Terminal
        entries={history.map(entry)}
        input={input}
        active
        t={messages.en}
        onInput={setInput}
        onRun={onRun}
      />
    )
  }

  render(<Owner />)
  return {
    onRun,
    user: userEvent.setup(),
    line: () => screen.getByRole<HTMLInputElement>('textbox').value,
  }
}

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
