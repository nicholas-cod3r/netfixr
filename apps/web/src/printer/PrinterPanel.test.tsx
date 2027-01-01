import type { NetworkInfo } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { PrinterPanel } from './PrinterPanel.tsx'

const manual: NetworkInfo = {
  mac: '02:00:00:00:00:0A',
  automatic: false,
  ip: '192.168.1.30',
  mask: '255.255.255.0',
  gateway: '192.168.1.1',
  dns: [],
  status: 'noInternet',
}

const setup = (network: Partial<NetworkInfo> = {}, accepted = true, isPrinting = false) => {
  const onConfigure = vi.fn(async () => accepted)

  render(
    <PrinterPanel
      network={{ ...manual, ...network }}
      isPrinting={isPrinting}
      onConfigure={onConfigure}
    />,
  )

  return { onConfigure, user: userEvent.setup() }
}

const button = (name: string) => screen.getByRole('button', { name })
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const form = () => screen.queryByRole('form', { name: 'Network settings' })
const values = () => screen.getAllByRole('definition').map((item) => item.textContent)

afterEach(cleanup)

it('shows the settings', () => {
  setup()

  expect(values()).toEqual([
    'Connected',
    'Manual',
    '192.168.1.30',
    '255.255.255.0',
    '192.168.1.1',
    '02:00:00:00:00:0A',
  ])
})

it.each([
  [false, 'Ready'],
  [true, 'Printing…'],
])('shows whether it is printing: %s', (isPrinting, title) => {
  setup({}, true, isPrinting)
  expect(screen.getByRole('heading').textContent).toBe(title)
})

it('shows when it has got no settings', () => {
  setup({ automatic: true, ip: '', mask: '', gateway: '', status: 'disconnected' })

  expect(values()).toEqual([
    'Not connected',
    'Automatic (DHCP)',
    '–',
    '–',
    '–',
    '02:00:00:00:00:0A',
  ])
})

it('saves what was typed, and asks for no DNS server', async () => {
  const { user, onConfigure } = setup()
  await user.click(button('Network settings'))
  expect(screen.queryByRole('textbox', { name: /DNS/ })).toBeNull()
  await user.type(field('IP address'), '1')
  await user.click(button('Save'))

  const typed = {
    mask: '255.255.255.0',
    gateway: '192.168.1.1',
    preferredDns: '',
    alternateDns: '',
  }

  expect(onConfigure.mock.calls).toEqual([[{ automatic: false, ip: '192.168.1.301', ...typed }]])
  expect(form()).toBeNull()
})

it('keeps what was typed when it is refused, until the player gives it up', async () => {
  const { user, onConfigure } = setup({}, false)
  await user.click(button('Network settings'))
  await user.type(field('IP address'), 'x{Enter}')
  expect([field('IP address').value, onConfigure.mock.calls.length]).toEqual(['192.168.1.30x', 1])
  await user.click(button('Cancel'))
  expect(form()).toBeNull()
  await user.click(button('Network settings'))
  expect(field('IP address').value).toBe('192.168.1.30')
  // Not handled by the page, which would leave the printer. Other keys are.
  expect(fireEvent.keyDown(field('IP address'), { key: 'a' })).toBe(true)
  expect(fireEvent.keyDown(field('IP address'), { key: 'Escape' })).toBe(false)
  expect(form()).toBeNull()
})
