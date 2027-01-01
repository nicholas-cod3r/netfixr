import type { VisibleDesktop, VisibleEditor } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../../i18n/messages.ts'
import { newDesktop, show } from '../desktop-state.ts'
import { LinuxDesktop } from './LinuxDesktop.tsx'

interface Options {
  readonly editor?: VisibleEditor
  /** The terminal is open already. */
  readonly open?: boolean
  readonly live?: boolean
}

const setup = ({ editor, open = false, live = true }: Options = {}) => {
  const [onRun, onSaveFile, onCloseEditor] = [vi.fn(), vi.fn(async () => true), vi.fn()]
  const [onShutDown, onRestart, onBrowse] = [vi.fn(), vi.fn(), vi.fn()]

  const Owner = () => {
    const [state, setState] = useState(open ? show('terminal')(newDesktop) : newDesktop)

    const shown: VisibleDesktop = {
      system: 'linux',
      terminal: {
        entries: [],
        prompt: 'user@pc-03:~$ ',
        files: { directory: '/home/user', paths: [] },
        ...(editor ? { editor } : {}),
      },
      network: {
        mac: '',
        automatic: false,
        ip: '',
        mask: '',
        gateway: '',
        dns: [],
        status: 'noInternet',
      },
      starts: 0,
    }

    return (
      <>
        <LinuxDesktop
          shown={shown}
          state={state}
          live={live}
          t={messages.en}
          onChange={setState}
          onRun={onRun}
          onInterrupt={vi.fn()}
          onConfigure={async () => true}
          onConfigurePrinter={async () => true}
          onRemovePrinter={vi.fn()}
          onPrintTestPage={vi.fn()}
          onBrowse={onBrowse}
          onConfigureRouter={async () => true}
          onSaveFile={onSaveFile}
          onCloseEditor={onCloseEditor}
          onShutDown={onShutDown}
          onRestart={onRestart}
        />
        <output>{JSON.stringify(state.nano)}</output>
      </>
    )
  }

  render(<Owner />)
  return {
    onRun,
    onBrowse,
    onSaveFile,
    onCloseEditor,
    onShutDown,
    onRestart,
    user: userEvent.setup(),
    nano: () => document.querySelector('output')!.textContent,
  }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const menu = () => screen.queryByRole('dialog', { name: 'System menu' })
const terminal = () => screen.queryByRole('region', { name: 'Terminal' })

afterEach(cleanup)

describe('the terminal', () => {
  it('is opened, put away and brought back with its icon', async () => {
    const { user, onRun } = setup()
    expect([terminal(), button('Terminal').className]).toEqual([null, ''])
    await user.click(button('Terminal'))
    expect(button('Terminal').className).toBe('running')
    await user.keyboard('ls{Enter}')
    expect(onRun.mock.calls).toEqual([['ls']])
    await user.click(button('Terminal'))
    expect(terminal()).toBeNull()
    await user.click(button('Terminal'))
    expect(terminal()).not.toBeNull()
    await user.click(button('Close Terminal'))
    expect([terminal(), button('Terminal').className]).toEqual([null, ''])
  })

  it('does not take the focus when it is only seen from a distance', () => {
    setup({ open: true, live: false })
    expect(document.activeElement).toBe(document.body)
  })

  it('is closed with Ctrl+D, and then it is over', async () => {
    const { user, onRun } = setup({ open: true })
    await user.keyboard('{Control>}d{/Control}')
    expect([terminal(), onRun.mock.calls]).toEqual([null, [['exit']]])
  })

  it('gives its place to the editor while a file is open', async () => {
    const editor = { path: '/home/user/a', text: '', isNew: true, writable: true }
    const { user, nano, onSaveFile, onCloseEditor } = setup({ open: true, editor })
    expect(screen.queryByRole('textbox', { name: 'Command' })).toBeNull()
    await user.keyboard('b')
    expect(nano()).toContain('"text":"b"')
    await user.keyboard('{Control>}o{/Control}{Enter}')
    expect(onSaveFile.mock.calls).toEqual([['b\n']])
    expect(onCloseEditor).not.toHaveBeenCalled()
    await user.keyboard('{Control>}x{/Control}n')
    expect(onCloseEditor).toHaveBeenCalledOnce()
    // The next file begins anew.
    expect(nano()).toBe('null')
  })
})

describe('the web browser', () => {
  it('is another program, which can be used beside the terminal', async () => {
    const { user, onBrowse, onRun } = setup({ open: true })
    await user.click(button('Web Browser'))
    await user.keyboard('192.168.1.1{Enter}')
    expect([onBrowse.mock.calls, onRun.mock.calls]).toEqual([[['192.168.1.1']], []])
    expect(screen.getAllByRole('region')).toHaveLength(2)
    await user.click(button('Terminal'))
    await user.keyboard('ls{Enter}')
    expect(onRun.mock.calls).toEqual([['ls']])
  })
})

describe('the system menu', () => {
  const open = async () => {
    const result = setup()
    await result.user.click(button(/^System menu/))
    return result
  }

  it('tells about the network, and turns the computer off or restarts it', async () => {
    const { user, onShutDown, onRestart } = await open()
    expect(menu()!.textContent).toContain('WiredNo internet access')
    await user.click(button('Restart'))
    expect([onRestart, onShutDown].map((call) => call.mock.calls.length)).toEqual([1, 0])
    await user.click(button('Power Off'))
    expect([onRestart, onShutDown].map((call) => call.mock.calls.length)).toEqual([1, 1])
  })

  it('goes away with its button, a click elsewhere and Esc', async () => {
    const { user } = await open()
    await user.click(menu()!)
    expect(menu()).not.toBeNull()
    await user.click(button(/^System menu/))
    expect(menu()).toBeNull()
    await user.click(button(/^System menu/))
    await user.click(document.querySelector('.windows')!)
    expect(menu()).toBeNull()
    await user.click(button(/^System menu/))
    // Not handled by the page, which would close the monitor. The next one is.
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(false)
    expect(menu()).toBeNull()
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(true)
  })
})
