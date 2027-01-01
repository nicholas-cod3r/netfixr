import type { NetworkInfo, PrinterInfo, VisibleDesktop } from '@netfixr/engine'
import { cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../../i18n/messages.ts'
import { newDesktop, show, showSettings, type DesktopChange } from '../desktop-state.ts'
import { WindowsDesktop } from './WindowsDesktop.tsx'

const network: NetworkInfo = {
  mac: '02:00:00:00:00:0A',
  automatic: false,
  ip: '192.168.10.22',
  mask: '255.255.255.0',
  gateway: '192.168.10.1',
  dns: ['192.168.1.1', '9.9.9.9'],
  status: 'connected',
}

interface Options {
  readonly tickets?: { readonly title: string; readonly content: string }
  readonly status?: NetworkInfo['status']
  readonly automatic?: boolean
  readonly printer?: PrinterInfo
  /** What has been done on the desktop before. */
  readonly before?: readonly DesktopChange[]
  readonly accepted?: boolean
  readonly live?: boolean
}

const setup = ({
  status = 'connected',
  automatic = false,
  before = [],
  accepted = true,
  live = true,
  tickets,
  printer,
}: Options = {}) => {
  const [onRun, onConfigure] = [vi.fn(), vi.fn(async () => accepted)]
  const [onShutDown, onRestart, onBrowse] = [vi.fn(), vi.fn(), vi.fn()]
  const [onRemovePrinter, onPrintTestPage] = [vi.fn(), vi.fn()]
  const onConfigurePrinter = vi.fn(async () => accepted)

  const shown: VisibleDesktop = {
    system: 'windows',
    terminal: { entries: [], prompt: 'C:\\>' },
    network: { ...network, status, automatic },
    ...(printer ? { printer } : {}),
    starts: 0,
  }

  const Owner = () => {
    const [state, setState] = useState(() =>
      before.reduce((current, change) => change(current), newDesktop),
    )

    return (
      <WindowsDesktop
        shown={shown}
        state={state}
        t={messages.en}
        tickets={tickets}
        onChange={setState}
        onRun={onRun}
        onInterrupt={vi.fn()}
        onConfigure={onConfigure}
        onConfigurePrinter={onConfigurePrinter}
        onRemovePrinter={onRemovePrinter}
        onPrintTestPage={onPrintTestPage}
        onBrowse={onBrowse}
        onConfigureRouter={async () => true}
        onSaveFile={async () => true}
        onCloseEditor={() => undefined}
        onShutDown={onShutDown}
        onRestart={onRestart}
        live={live}
      />
    )
  }

  render(<Owner />)

  return {
    onRun,
    onConfigure,
    onConfigurePrinter,
    onRemovePrinter,
    onPrintTestPage,
    onBrowse,
    onShutDown,
    onRestart,
    user: userEvent.setup(),
  }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const popup = (name: string) => screen.queryByRole('dialog', { name })
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const commandLine = () => field('Command')
const taskbar = () => within(screen.getByRole('toolbar', { name: 'Taskbar' }))

/** The windows that can be seen, the one in front last. */
const windows = () =>
  screen
    .queryAllByRole('region')
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map((item) => item.getAttribute('aria-label'))

const [settings, terminal] = [show('settings'), show('terminal')]

afterEach(cleanup)

describe('the start menu', () => {
  it('opens and closes with its button', async () => {
    const { user } = setup()
    expect([windows(), popup('Start menu')]).toEqual([[], null])
    await user.click(button('Start'))
    expect(button('Start').getAttribute('aria-expanded')).toBe('true')
    await user.click(button('Start'))
    expect(popup('Start menu')).toBeNull()
  })

  it('starts a program', async () => {
    const { user } = setup()
    await user.click(button('Start'))
    await user.click(button('Command Prompt'))
    expect([windows(), popup('Start menu')]).toEqual([['Command Prompt'], null])
    expect(document.activeElement).toBe(commandLine())
  })

  it.each([
    ['cmd', 'Command Prompt'],
    ['  SETT', 'Network & internet'],
    ['network', 'Network & internet'],
    ['ip', 'Ethernet'],
    ['printer', 'Printers & scanners'],
  ])('finds a program or a setting by "%s"', async (query, heading) => {
    const { user } = setup()
    await user.click(button('Start'))
    await user.keyboard(`${query}{Enter}`)
    expect(popup('Start menu')).toBeNull()
    expect(screen.getAllByRole('heading').at(-1)?.textContent).toMatch(new RegExp(`${heading}$`))
  })

  it('lists everything that was found', async () => {
    const { user } = setup()
    await user.click(button('Start'))
    await user.keyboard('network')

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Network & internet settingsSystem settings',
      'Ethernet settingsSystem settings',
    ])

    await user.click(button(/^Ethernet settings/))
    expect(button('Edit IP assignment')).toBeTruthy()
  })

  it('opens nothing without a result or a question', async () => {
    const { user } = setup()
    await user.click(button('Start'))
    await user.keyboard('{Enter}')
    await user.keyboard('camera{Enter}')
    expect(screen.getByText('No results found for “camera”')).toBeTruthy()
    expect(windows()).toEqual([])
  })
})

describe('the power button of the start menu', () => {
  it('offers to shut down or to restart', async () => {
    const { user, onShutDown, onRestart } = setup()
    await user.click(button('Start'))
    expect(screen.queryByRole('button', { name: 'Shut down' })).toBeNull()
    await user.click(button('Power'))
    await user.click(button('Shut down'))
    expect([onShutDown.mock.calls.length, onRestart.mock.calls.length]).toEqual([1, 0])
    await user.click(button('Restart'))
    expect([onShutDown.mock.calls.length, onRestart.mock.calls.length]).toEqual([1, 1])
    await user.click(button('Power'))
    expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull()
  })
})

describe('a popup', () => {
  /** Whether the browser may close the monitor. */
  const pressEscape = (): boolean => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

  it('closes with Esc without leaving the computer', async () => {
    const { user } = setup({ before: [terminal] })
    await user.click(button('Start'))
    fireEvent.keyDown(document.activeElement!, { key: 'a' })
    expect(popup('Start menu')).not.toBeNull()
    expect(pressEscape()).toBe(false)
    expect(popup('Start menu')).toBeNull()
    // The program gets back what is typed.
    expect(document.activeElement).toBe(commandLine())
    expect(pressEscape()).toBe(true)
  })

  it('closes with a click elsewhere, but not with one inside', async () => {
    const { user } = setup({ before: [settings] })
    await user.click(button('Start'))
    await user.click(screen.getByText('Pinned'))
    expect(popup('Start menu')).not.toBeNull()
    await user.click(screen.getByRole('heading', { name: 'Settings' }))
    expect(popup('Start menu')).toBeNull()
  })

  it('gives way to the other one', async () => {
    const { user } = setup()
    await user.click(button('Start'))
    await user.click(button(/^Network:/))
    expect([popup('Start menu'), popup('Network') !== null]).toEqual([null, true])
  })
})

describe('the tray', () => {
  it.each([
    ['connected', 'Connected'],
    ['noInternet', 'No internet access'],
    ['disconnected', 'Not connected'],
    ['conflict', 'IP address conflict'],
  ] as const)('shows when the network is %s', async (status, text) => {
    const { user } = setup({ status })
    await user.click(button(`Network: ${text}`))
    expect(popup('Network')!.textContent).toContain(`Ethernet${text}`)
    await user.click(button('Network and internet settings'))
    expect(popup('Network')).toBeNull()
    expect(within(screen.getByRole('region')).getByText(text)).toBeTruthy()
    expect(button(/^Ethernet/)).toBeTruthy()
  })

  it('reacts to the right button too', () => {
    setup()
    const event = createEvent.contextMenu(button(/^Network:/))
    fireEvent(button(/^Network:/), event)
    expect([event.defaultPrevented, popup('Network') !== null]).toEqual([true, true])
  })
})

describe('the taskbar', () => {
  it('has a button for each running program', async () => {
    const { user } = setup({ before: [settings, terminal] })

    const [first, second] = ['Settings', 'Command Prompt'].map((name) =>
      taskbar().getByRole('button', { name }),
    ) as [HTMLElement, HTMLElement]

    const current = () => [first, second].map((item) => item.getAttribute('aria-current'))

    expect([windows(), current()]).toEqual([
      ['Settings', 'Command Prompt'],
      ['false', 'true'],
    ])

    await user.click(first)

    expect([windows(), current()]).toEqual([
      ['Command Prompt', 'Settings'],
      ['true', 'false'],
    ])

    // The button of the program in front puts it away, and brings it back.
    await user.click(first)
    expect([windows(), current()]).toEqual([['Command Prompt'], ['false', 'true']])
    await user.click(first)
    expect(windows()).toEqual(['Command Prompt', 'Settings'])
  })

  it('has no button for programs that do not run', () => {
    setup()
    expect(taskbar().queryByRole('button', { name: 'Settings' })).toBeNull()
  })
})

describe('the tickets', () => {
  const tickets = { title: 'Hibajegyek', content: 'Nincs internet' }

  it('are only on a computer that has them', async () => {
    const { user } = setup()
    expect(taskbar().queryByRole('button', { name: 'Hibajegyek' })).toBeNull()
    await user.click(button('Start'))
    await user.keyboard('help desk')
    expect(screen.getByText(/No results found/)).toBeTruthy()
  })

  it('can always be opened from the taskbar', async () => {
    const { user } = setup({ tickets })
    const shortcut = taskbar().getByRole('button', { name: 'Hibajegyek' })
    expect(shortcut.className).toBe('')
    await user.click(shortcut)
    expect(screen.getByRole('region', { name: 'Hibajegyek' }).textContent).toContain('internet')
    expect(shortcut.className).toBe('running')
  })

  it('are found in the start menu too', async () => {
    const { user } = setup({ tickets })
    await user.click(button('Start'))
    await user.keyboard('help desk{Enter}')
    expect(windows()).toEqual(['Hibajegyek'])
  })
})

describe('a window', () => {
  it('comes to the front with a click, or when the focus gets into it', async () => {
    const { user } = setup({ before: [terminal, settings] })
    await user.click(screen.getByRole('log'))
    expect(windows()).toEqual(['Settings', 'Command Prompt'])
    expect(document.activeElement).toBe(commandLine())
    fireEvent.focus(button(/^Ethernet/))
    expect(windows()).toEqual(['Command Prompt', 'Settings'])
  })

  it('can be minimized, maximized, restored and closed', async () => {
    const { user } = setup({ before: [terminal] })
    const region = screen.getByRole('region')
    await user.click(button('Maximize Command Prompt'))
    expect(region.classList.contains('maximized')).toBe(true)
    await user.click(button('Restore Command Prompt'))
    expect(region.classList.contains('maximized')).toBe(false)
    await user.dblClick(screen.getByRole('heading', { name: 'Command Prompt' }))
    expect(region.classList.contains('maximized')).toBe(true)
    await user.click(button('Minimize Command Prompt'))
    expect(windows()).toEqual([])
    await user.click(button('Command Prompt'))
    await user.click(button('Close Command Prompt'))

    expect([windows(), taskbar().queryByRole('button', { name: 'Command Prompt' })]).toEqual([
      [],
      null,
    ])
  })

  it('leaves the focus where it is when its title is grabbed', async () => {
    const { user } = setup({ before: [terminal] })
    await user.click(screen.getByRole('heading', { name: 'Command Prompt' }))
    expect(document.activeElement).toBe(commandLine())
  })

  it('can be dragged by its title, but not out of the screen', () => {
    setup({ before: [terminal] })
    const title = screen.getByRole('heading', { name: 'Command Prompt' })
    const region = screen.getByRole('region')

    region.parentElement!.getBoundingClientRect = () => new DOMRect(100, 50, 800, 400)

    const at = (clientX: number, clientY: number, button = 0) => ({ clientX, clientY, button })
    const place = () => region.style.transform

    // Neither without a button nor with the right one.
    fireEvent.pointerMove(title, at(400, 300))
    fireEvent.pointerDown(title, at(200, 100, 2))
    fireEvent.pointerMove(title, at(400, 300))
    expect(place()).toBe('translate(0px)')
    fireEvent.pointerDown(title, at(200, 100))
    fireEvent.pointerMove(title, at(230, 90))
    expect(place()).toBe('translate(30px, -10px)')
    fireEvent.pointerMove(title, at(2000, -500))
    expect(place()).toBe('translate(700px, -50px)')
    fireEvent.pointerUp(title)
    fireEvent.pointerMove(title, at(230, 90))
    expect(place()).toBe('translate(700px, -50px)')
    // The next drag goes on from there.
    fireEvent.pointerDown(title, at(890, 60))
    fireEvent.pointerMove(title, at(790, 160))
    expect(place()).toBe('translate(600px, 50px)')
    fireEvent.pointerCancel(title)
    fireEvent.doubleClick(title)
    fireEvent.pointerDown(title, at(200, 100))
    fireEvent.pointerMove(title, at(230, 90))
    expect(place()).toBe('')
    fireEvent.doubleClick(title)
    expect(place()).toBe('translate(600px, 50px)')
  })
})

describe('the settings', () => {
  const values = () => screen.getAllByRole('definition').map((item) => item.textContent)

  it('lead to the addresses and back', async () => {
    const { user } = setup({ before: [settings] })
    expect(screen.queryByRole('definition')).toBeNull()
    await user.click(button(/^Ethernet/))

    expect(values()).toEqual([
      '192.168.10.22',
      '255.255.255.0',
      '192.168.10.1',
      '192.168.1.1, 9.9.9.9',
      '02:00:00:00:00:0A',
    ])

    await user.click(within(screen.getByRole('heading', { name: /Ethernet$/ })).getByRole('button'))

    expect(screen.queryByRole('definition')).toBeNull()
  })

  const edit = async (options: Options = {}) => {
    const result = setup({ before: [showSettings('ethernet')], ...options })
    await result.user.click(button('Edit IP assignment'))
    return result
  }

  it('are edited as they are, and saved as they were typed', async () => {
    const { user, onConfigure } = await edit()
    expect(document.activeElement).toBe(field('IP address'))
    await user.clear(field('IP address'))
    await user.keyboard('192.168.1.22')
    await user.clear(field('Gateway'))
    await user.clear(field('Alternate DNS'))
    expect(onConfigure).not.toHaveBeenCalled()
    await user.click(button('Save'))

    expect(onConfigure.mock.calls).toEqual([
      [
        {
          automatic: false,
          ip: '192.168.1.22',
          mask: '255.255.255.0',
          gateway: '',
          preferredDns: '192.168.1.1',
          alternateDns: '',
        },
      ],
    ])

    expect(popup('Edit IP settings')).toBeNull()
  })

  it('can be corrected when they are refused', async () => {
    const { user } = await edit({ accepted: false })
    await user.keyboard('x{Enter}')
    expect(field('IP address').value).toBe('192.168.10.22x')
  })

  it('stay the same when the player changes their mind', async () => {
    const { user, onConfigure } = await edit()
    await user.keyboard('x')
    await user.click(button('Cancel'))
    expect(popup('Edit IP settings')).toBeNull()
    await user.click(button('Edit IP assignment'))
    expect(field('IP address').value).toBe('192.168.10.22')
    // Not handled by the browser, which would close the monitor.
    expect(fireEvent.keyDown(field('IP address'), { key: 'Escape' })).toBe(false)
    expect(popup('Edit IP settings')).toBeNull()
    expect(onConfigure).not.toHaveBeenCalled()
  })
})

describe('automatic addresses', () => {
  const edit = async (automatic: boolean) => {
    const result = setup({ automatic, before: [showSettings('ethernet')] })
    await result.user.click(button('Edit IP assignment'))
    return result
  }

  const assignment = () =>
    screen.getByRole<HTMLSelectElement>('combobox', { name: 'IP assignment' })

  it('can be chosen instead of typing them', async () => {
    const { user, onConfigure } = await edit(false)
    expect(screen.getByText('Manual', { selector: 'strong' })).toBeTruthy()
    await user.selectOptions(assignment(), 'automatic')
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(button('Save'))
    expect(onConfigure).toHaveBeenCalledWith(expect.objectContaining({ automatic: true }))
  })

  it('can be replaced by hand, starting from those that the computer has', async () => {
    const { user } = await edit(true)
    expect(screen.getByText('Automatic (DHCP)', { selector: 'strong' })).toBeTruthy()
    expect(document.activeElement).toBe(assignment())
    await user.selectOptions(assignment(), 'manual')
    expect(field('IP address').value).toBe('192.168.10.22')
  })
})

describe('the areas of the settings', () => {
  const area = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('button', { name })

  it('lead to their first page, and show where the player is', async () => {
    const { user } = setup({ before: [showSettings('ethernet')] })
    const [devices, network] = [area('Bluetooth & devices'), area('Network & internet')]
    const current = () => [devices, network].map((item) => item.getAttribute('aria-current'))
    expect(current()).toEqual([null, 'true'])
    await user.click(devices)
    expect(current()).toEqual(['true', null])
    expect(button(/^Printers & scanners/).textContent).toContain('No printer has been added')
    await user.click(network)
    expect(button(/^Ethernet/)).toBeTruthy()
  })
})

describe('the settings of the printer', () => {
  const before = [showSettings('printers')]

  const printer = (change: Partial<PrinterInfo> = {}): PrinterInfo => ({
    address: '192.168.1.30',
    status: 'ready',
    waiting: 0,
    ...change,
  })

  const address = () => field('IP address of the printer')

  it('are reached through the devices, and lead back there', async () => {
    const { user } = setup({ before: [showSettings('devices')], printer: printer() })
    expect(button(/^Printers & scanners/).textContent).toContain('Network printer')
    await user.click(button(/^Printers & scanners/))
    const heading = screen.getByRole('heading', { name: /Printers & scanners$/ })
    await user.click(within(heading).getByRole('button'))
    expect(button(/^Printers & scanners/)).toBeTruthy()
  })

  it.each([
    ['ready', 'Ready', 'can be reached'],
    ['offline', 'Offline', 'No printer answers'],
  ] as const)('tell when it is %s', (status, name, detail) => {
    setup({ before, printer: printer({ status, waiting: 2 }) })
    const { textContent } = screen.getByRole('region')
    expect(textContent).toContain(`Network printer: ${name}`)
    expect(textContent).toContain(detail)
    expect(textContent).toContain('print queue: 2')
  })

  it('let a printer be added', async () => {
    const { user, onConfigurePrinter } = setup({ before })
    await user.click(button('Add a printer'))
    expect(popup('Add a printer')).not.toBeNull()
    expect(document.activeElement).toBe(address())
    await user.keyboard('192.168.1.30{Enter}')
    expect(onConfigurePrinter.mock.calls).toEqual([['192.168.1.30']])
    expect(popup('Add a printer')).toBeNull()
  })

  it('let its address be changed, and corrected when it is refused', async () => {
    const { user } = setup({ before, printer: printer(), accepted: false })
    await user.click(button('Change the IP address of the printer'))
    expect(popup('Change the IP address')).not.toBeNull()
    await user.keyboard('x{Enter}')
    expect(address().value).toBe('192.168.1.30x')
    await user.click(button('Cancel'))
    await user.click(button('Change the IP address of the printer'))
    expect(address().value).toBe('192.168.1.30')
  })

  it.each([
    [1, 'ready', 'is being sent to the printer'],
    [0, 'ready', 'has been sent to the printer'],
    [1, 'offline', 'waits until the printer can be reached'],
  ] as const)('say that a test page (%i, %s) %s', async (waiting, status, message) => {
    const { user, onPrintTestPage } = setup({ before, printer: printer({ waiting, status }) })
    expect(screen.queryByRole('status')).toBeNull()
    await user.click(button('Print test page'))
    expect(onPrintTestPage).toHaveBeenCalledOnce()
    expect(screen.getByRole('status').textContent).toContain(message)
  })

  it('let the printer be removed', async () => {
    const { user, onRemovePrinter } = setup({ before, printer: printer() })
    await user.click(button('Print test page'))
    await user.click(button('Remove the printer'))
    expect(onRemovePrinter).toHaveBeenCalledOnce()
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('the web browser', () => {
  it('opens what is typed', async () => {
    const { user, onBrowse } = setup()
    await user.click(button('Start'))
    await user.keyboard('router{Enter}')
    await user.keyboard('192.168.1.1{Enter}')
    expect(onBrowse.mock.calls).toEqual([['192.168.1.1']])
  })
})

describe('the command prompt', () => {
  it('does not take the focus when it is only seen from a distance', () => {
    setup({ before: [terminal], live: false })
    expect(document.activeElement).toBe(document.body)
  })

  it('runs what is typed', async () => {
    const { user, onRun } = setup({ before: [terminal] })
    await user.keyboard('ipconfig{Enter}')
    expect(onRun.mock.calls).toEqual([['ipconfig']])
    expect(commandLine().value).toBe('')
  })

  it('is closed with a command, and then it is over', async () => {
    const { user, onRun } = setup({ before: [terminal] })
    await user.keyboard('exit{Enter}')
    expect([windows(), onRun.mock.calls]).toEqual([[], [['exit']]])
  })
})
