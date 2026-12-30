import type { VisibleEditor } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NanoState } from '../desktop-state.ts'
import { Nano } from './Nano.tsx'

const file: VisibleEditor = {
  path: '/etc/resolv.conf',
  text: '# first\nsecond\n',
  isNew: false,
  writable: true,
}

const setup = (change: Partial<VisibleEditor> = {}, accepted = true, active = true) => {
  const onClose = vi.fn()
  const onSave = vi.fn<(text: string) => Promise<boolean>>()

  const Owner = () => {
    const [saved, setSaved] = useState({ ...file, ...change })
    const [state, setState] = useState<NanoState | null>(null)

    onSave.mockImplementation(async (text) => {
      if (accepted) {
        setSaved({ ...saved, text, isNew: false })
      }

      return accepted
    })

    return (
      <Nano
        file={saved}
        state={state}
        active={active}
        onChange={setState}
        onSave={onSave}
        onClose={onClose}
      />
    )
  }

  render(<Owner />)
  return { onClose, onSave, user: userEvent.setup() }
}

const text = () => screen.getByRole<HTMLTextAreaElement>('textbox')
const message = () => screen.getByRole('status').textContent
const isModified = () => screen.queryByText('Modified') !== null
const shortcuts = () => screen.getAllByRole('button').map((item) => item.textContent)
const [writeOut, exit] = ['{Control>}o{/Control}', '{Control>}x{/Control}']

afterEach(cleanup)

describe('opening a file', () => {
  it.each<[Partial<VisibleEditor>, string]>([
    [{}, '[ Read 2 lines ]'],
    [{ text: 'one' }, '[ Read 1 line ]'],
    [{ text: '' }, '[ Read 0 lines ]'],
    [{ text: '', isNew: true }, '[ New File ]'],
    [{ writable: false }, "[ File '/etc/resolv.conf' is unwritable ]"],
  ])('with %j says "%s"', (change, expected) => {
    setup(change)
    expect(message()).toBe(expected)
    expect(document.activeElement).toBe(text())
  })

  it('does not take the focus when it is only seen from a distance', () => {
    setup({}, true, false)
    expect(document.activeElement).toBe(document.body)
  })
})

describe('saving', () => {
  it('asks first, and then says what it has done', async () => {
    const { user, onSave, onClose } = setup()
    await user.type(text(), 'third')
    expect([isModified(), message()]).toEqual([true, ''])
    await user.keyboard(writeOut)
    expect(message()).toBe('File Name to Write: /etc/resolv.conf')
    expect([text().readOnly, onSave.mock.calls]).toEqual([true, []])
    await user.keyboard('{Enter}')
    // With the line break that was missing at the end.
    expect(onSave.mock.calls).toEqual([['# first\nsecond\nthird\n']])
    expect([message(), isModified()]).toEqual(['[ Wrote 3 lines ]', false])
    expect([text().readOnly, onClose.mock.calls]).toEqual([false, []])
  })

  it.each(['', 'a\n'])('leaves %j as it is', async (content) => {
    const { user, onSave } = setup({ text: content })
    await user.keyboard(`${writeOut}{Enter}`)
    expect(onSave.mock.calls).toEqual([[content]])
  })

  it('can be called off', async () => {
    const { user, onSave } = setup()
    await user.keyboard(writeOut)
    // Not handled by the page, which would close the monitor.
    expect(fireEvent.keyDown(text(), { key: 'Escape' })).toBe(false)
    expect([message(), text().readOnly]).toEqual(['', false])
    await user.keyboard(`${writeOut}{Control>}c{/Control}`)
    expect(message()).toBe('')
    expect(fireEvent.keyDown(text(), { key: 'Escape' })).toBe(true)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('does not lose what was typed when it is refused', async () => {
    const { user, onClose } = setup({}, false)
    await user.type(text(), 'x')
    await user.keyboard(`${exit}y{Enter}`)
    expect([isModified(), message(), text().readOnly]).toEqual([true, '', false])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('is denied without the right to it', async () => {
    const { user, onSave } = setup({ writable: false })
    await user.type(text(), 'x')
    await user.keyboard(`${writeOut}{Enter}`)
    expect(message()).toBe('[ Error writing /etc/resolv.conf: Permission denied ]')
    expect([onSave.mock.calls, isModified()]).toEqual([[], true])
  })
})

describe('leaving', () => {
  it('needs no question when nothing has changed', async () => {
    const { user, onClose } = setup()
    await user.keyboard(exit)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('offers to save the changes', async () => {
    const { user, onSave, onClose } = setup()
    await user.type(text(), 'x')
    await user.keyboard(exit)
    expect(message()).toBe('Save modified buffer?')
    expect(shortcuts()).toEqual(['Y Yes', 'N No', '^C Cancel'])
    // Any other key does nothing.
    await user.keyboard('q')
    expect(message()).toBe('Save modified buffer?')
    await user.keyboard('y')
    expect(shortcuts()).toEqual(['Enter Confirm', '^C Cancel'])
    expect(onClose).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect([onSave.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1])
  })

  it('can give up the changes, also with the mouse', async () => {
    const { user, onSave, onClose } = setup()
    await user.type(text(), 'x')
    await user.click(screen.getByRole('button', { name: /Exit/ }))
    await user.click(screen.getByRole('button', { name: /No/ }))
    expect([onSave.mock.calls.length, onClose.mock.calls.length]).toEqual([0, 1])
  })
})

describe('the Tab key', () => {
  it('is typed into the text where the cursor is', async () => {
    const { user } = setup({ text: 'ab' })
    text().setSelectionRange(1, 1)
    await user.keyboard('{Tab}')
    expect([text().value, text().selectionStart]).toEqual(['a\tb', 2])
    expect(document.activeElement).toBe(text())
  })

  it('means nothing in a question, and leads on from the buttons', async () => {
    const { user } = setup({ text: 'ab' })
    await user.keyboard(`${writeOut}{Tab}`)
    expect([text().value, document.activeElement]).toEqual(['ab', text()])
    screen.getByRole('button', { name: /Confirm/ }).focus()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Cancel/ }))
    text().focus()
    await user.tab({ shift: true })
    expect(document.activeElement).not.toBe(text())
  })
})

describe('the Ctrl keys', () => {
  it('save at once with S, unless there is a question', async () => {
    const { user, onSave } = setup()
    await user.keyboard('{Control>}s{/Control}')
    expect([onSave.mock.calls.length, message()]).toEqual([1, '[ Wrote 2 lines ]'])
    await user.keyboard(`${writeOut}{Control>}s{/Control}`)
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('are kept from the browser, except for editing', () => {
    setup()
    const isLeft = (key: string) => fireEvent.keyDown(text(), { key, ctrlKey: true })
    expect([isLeft('d'), isLeft('k'), isLeft('v'), isLeft('c')]).toEqual([false, false, true, true])
  })
})
