import type { Locale } from '@netfixr/content'
import type { Page, PageError, RouterInfo } from '@netfixr/engine'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { Browser, type BrowserState } from './Browser.tsx'

const settings: RouterInfo = {
  online: true,
  internetIp: '198.51.100.24',
  ip: '192.168.1.1',
  mask: '255.255.255.0',
  dhcp: { enabled: true, first: '192.168.1.100', last: '192.168.1.199' },
  devices: [
    { mac: '02:00:00:00:00:0C', name: 'PC-03', ip: '192.168.1.23', automatic: false },
    { mac: '02:00:00:00:00:0A', name: 'PC-02', ip: '192.168.1.100', automatic: true },
    { mac: '02:00:00:00:00:0B', name: 'Phone', ip: '192.168.1.101', automatic: true },
  ],
  reservations: [{ mac: '02:00:00:00:00:0B', ip: '192.168.1.30' }],
}

const routerPage = (change: Partial<RouterInfo> = {}): Page => ({
  type: 'router',
  label: 'IT-013',
  settings: { ...settings, ...change },
})

interface Options {
  readonly page?: Page
  readonly active?: boolean
  readonly accepted?: boolean
  readonly locale?: Locale
}

const address = '192.168.1.1'

const setup = ({ page, active = true, accepted = true, locale = 'en' }: Options = {}) => {
  const [onBrowse, onConfigureRouter] = [vi.fn(), vi.fn(async () => accepted)]

  const Owner = () => {
    const [state, setState] = useState<BrowserState>({ address: null, router: {}, loads: 0 })
    return (
      <Browser
        shown={page && { address, page }}
        state={state}
        active={active}
        t={messages[locale]}
        onChange={setState}
        onBrowse={onBrowse}
        onConfigureRouter={onConfigureRouter}
      />
    )
  }

  const { container } = render(<Owner />)
  return { onBrowse, onConfigureRouter, container, user: userEvent.setup() }
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const saved = () => screen.getByRole('status').textContent

afterEach(cleanup)

describe('the address bar', () => {
  it('opens what is typed', async () => {
    const { user, onBrowse } = setup()
    expect([document.activeElement, button('Reload').disabled]).toEqual([field('Address'), true])
    await user.keyboard(' {Enter}')
    expect(onBrowse).not.toHaveBeenCalled()
    await user.keyboard('www.example.com{Enter}')
    expect(onBrowse.mock.calls).toEqual([[' www.example.com']])
  })

  it('shows what is open, and opens that again', async () => {
    const { user, onBrowse } = setup({ page: { type: 'website', host: 'a.com' } })
    expect(document.activeElement).toBe(document.body)
    expect(field('Address').value).toBe(address)
    await user.click(field('Address'))
    await user.keyboard('x')
    expect(field('Address').value).toBe('x')
    await user.click(button('Reload'))
    expect(field('Address').value).toBe(address)
    expect(onBrowse.mock.calls).toEqual([[address]])
  })

  it('does not take the focus when something else is in use', () => {
    setup({ active: false })
    expect(document.activeElement).toBe(document.body)
  })
})

describe('a page', () => {
  it('stands for any website', () => {
    const { container } = setup({ page: { type: 'website', host: 'a.com' } })
    expect(container.querySelector('.page')?.textContent).toMatch(/^a\.comThis website has loaded/)
  })

  it('says in the language of the game what a website says', () => {
    const { container } = setup({ page: { type: 'website', host: 'a.com' }, locale: 'hu' })
    expect(container.querySelector('.page p')?.textContent).toBe(messages.hu.websiteLoaded)
  })

  it('shows what has been searched for', () => {
    setup({ page: { type: 'search', query: 'is $& down' }, locale: 'hu' })
    expect(screen.getByText('Keresési találatok erre: „is $& down”')).toBeTruthy()
  })

  it.each([
    [true, 'Automatic (DHCP)'],
    [false, 'Manual'],
  ])('tells about the printer (automatic: %s)', (automatic, assignment) => {
    const network = { mac: '02:00:00:00:00:0C', ip: '192.168.1.30', mask: '', gateway: '', dns: [] }

    setup({
      page: {
        type: 'printer',
        label: 'PRN-01',
        network: { ...network, automatic, status: 'noInternet' },
      },
    })

    expect(screen.getAllByRole('definition').map((item) => item.textContent)).toEqual([
      'Ready',
      'Connected',
      '192.168.1.30',
      assignment,
      '02:00:00:00:00:0C',
    ])
  })

  it.each<[PageError, string]>([
    ['offline', 'no working network connection'],
    ['noNameServer', 'No DNS server has told the IP address of $&.com'],
    ['unknownName', 'There is no site called $&.com'],
    ['timedOut', '$&.com took too long to respond'],
    ['unreachable', 'Nothing on the network has answered on the way to $&.com'],
    ['refused', '$&.com refused to connect'],
  ])('tells what went wrong: %s', (reason, text) => {
    setup({ page: { type: 'error', host: '$&.com', reason } })
    expect(screen.getByRole('alert').textContent).toContain(text)
  })
})

describe('the page of the router', () => {
  const unchanged = {
    ip: '192.168.1.1',
    mask: '255.255.255.0',
    dhcp: true,
    first: '192.168.1.100',
    last: '192.168.1.199',
    reservations: settings.reservations,
  }

  const rows = (table: string) =>
    within(screen.getByRole('table', { name: table }))
      .getAllByRole('row')
      .map((row) => row.textContent)

  const definitions = () => screen.getAllByRole('definition').map((item) => item.textContent)

  it('shows the internet connection', () => {
    setup({ page: routerPage() })
    expect(definitions()).toEqual(['Connected', '198.51.100.24'])
  })

  it('shows when there is no internet connection', () => {
    setup({ page: routerPage({ online: false, internetIp: '' }) })

    expect(definitions()).toEqual([
      'Not connected',
      'None. Check the cable in the WAN port and the device of the provider.',
    ])
  })

  it('lists the devices with their addresses, and the reservations under their own title', () => {
    setup({ page: routerPage() })

    expect(rows('Devices')).toEqual([
      'DeviceMAC addressIP addressType',
      'PC-0302:00:00:00:00:0C192.168.1.23Static',
      'PC-0202:00:00:00:00:0A192.168.1.100DHCPReserve',
      'Phone02:00:00:00:00:0B192.168.1.101DHCPReserve',
    ])

    expect(screen.getByRole('heading', { name: 'Address reservations' })).toBeTruthy()
    expect(rows('Address reservations')).toEqual(['MAC addressIP address', 'Remove'])
    expect(field('MAC address of reservation 1').value).toBe('02:00:00:00:00:0B')
    expect(field('IP address of reservation 1').value).toBe('192.168.1.30')
  })

  it('has no tables as long as there is nothing to list', () => {
    setup({ page: routerPage({ devices: [], reservations: [] }) })
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('No devices have been found.')).toBeTruthy()
  })

  it('reserves an address that has been given, only once for each device', async () => {
    const { user, onConfigureRouter } = setup({ page: routerPage() })
    const [forPc, forPhone] = ['PC-02', 'Phone'].map((name) => `Reserve the address of ${name}`)
    expect([button(forPc!).disabled, button(forPhone!).disabled]).toEqual([false, true])
    await user.click(button(forPc!))
    expect(button(forPc!).disabled).toBe(true)
    await user.click(button('Save'))
    const added = { mac: '02:00:00:00:00:0A', ip: '192.168.1.100' }

    expect(onConfigureRouter.mock.calls).toEqual([
      [{ ...unchanged, reservations: [...settings.reservations, added] }],
    ])
  })

  it('saves everything that was typed', async () => {
    const { user, onConfigureRouter } = setup({ page: routerPage() })
    await user.clear(field('Last address'))
    await user.type(field('Last address'), '192.168.1.150')
    await user.click(button('Add reservation'))
    await user.type(field('MAC address of reservation 2'), '02-00')
    await user.type(field('IP address of reservation 2'), '192.168.1.50')
    await user.click(button('Remove reservation 1'))
    expect([onConfigureRouter.mock.calls.length, saved()]).toEqual([0, ''])
    await user.click(button('Save'))

    expect(onConfigureRouter.mock.calls).toEqual([
      [
        {
          ...unchanged,
          last: '192.168.1.150',
          reservations: [{ mac: '02-00', ip: '192.168.1.50' }],
        },
      ],
    ])

    expect(saved()).toBe('The settings have been saved.')
    // From here on it would not be true any more.
    await user.type(field('Subnet mask'), 'x')
    expect(saved()).toBe('')
  })

  it('is as new after it has been loaded again', async () => {
    const { user, container } = setup({ page: routerPage() })
    const before = container.querySelector('.page')
    await user.click(button('Save'))
    expect(saved()).toBe('The settings have been saved.')
    await user.click(button('Reload'))
    expect(saved()).toBe('')
    // The page starts at its top, too.
    expect(container.querySelector('.page')).not.toBe(before)
    await user.type(field('Subnet mask'), 'x')
    await user.click(button('Reload'))
    expect(field('Subnet mask').value).toBe('255.255.255.0')
  })

  it('keeps what was typed when it is refused, until the player gives it up', async () => {
    const { user } = setup({ page: routerPage(), accepted: false })
    await user.type(field('IP address of the router'), 'x{Enter}')
    expect([field('IP address of the router').value, saved()]).toEqual(['192.168.1.1x', ''])
    await user.click(button('Undo changes'))
    expect(field('IP address of the router').value).toBe('192.168.1.1')
  })

  it('has nothing to set about the addresses while none are given', async () => {
    const { user, onConfigureRouter } = setup({ page: routerPage() })
    const fields = ['First address', 'Last address', 'MAC address of reservation 1']
    const buttons = ['Reserve the address of PC-02', 'Remove reservation 1', 'Add reservation']

    const disabled = () => [
      ...fields.map((name) => field(name).disabled),
      ...buttons.map((name) => button(name).disabled),
    ]

    expect(new Set(disabled())).toEqual(new Set([false]))
    await user.click(screen.getByRole('checkbox'))
    expect(new Set(disabled())).toEqual(new Set([true]))
    await user.click(button('Save'))
    expect(onConfigureRouter.mock.calls).toEqual([[{ ...unchanged, dhcp: false }]])
  })
})
