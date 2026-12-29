import { tickets } from '@netfixr/content'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { playClick } from './sound/click.ts'
import { pointer, sizeScene } from './test-support/render-room.ts'
import { openLocalSession, type OpenSession } from './sessions/open-session.ts'

vi.mock('./sound/click.ts', () => ({ playClick: vi.fn() }))

const ticket = tickets[0]!

const setup = (openSession: OpenSession = openLocalSession) => {
  const result = render(<App ticket={ticket} openSession={openSession} initialLocale="en" />)
  return { ...result, user: userEvent.setup() }
}

const button = (name: string) => screen.getByRole('button', { name })

afterEach(cleanup)

describe('starting the game', () => {
  it('shows that it is loading, then the ticket', async () => {
    setup()
    expect(screen.getByText('Loading…')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: ticket.text.en.title })).toBeTruthy()
  })

  it('can be retried after a failure', async () => {
    const openSession = vi.fn(openLocalSession).mockRejectedValueOnce(new Error('offline'))
    const { user } = setup(openSession)
    await screen.findByRole('alert')
    await user.click(button('Try again'))
    expect(await screen.findByRole('heading', { name: ticket.text.en.title })).toBeTruthy()
    expect(openSession).toHaveBeenCalledTimes(2)
  })

  it('ignores a session that arrives after the page was left', async () => {
    let arrive = (): void => undefined

    const { unmount, container } = setup(
      (id) => new Promise((resolve) => (arrive = () => resolve(openLocalSession(id)))),
    )

    unmount()
    arrive()
    await openLocalSession(ticket.scenario.id)
    expect(container.innerHTML).toBe('')
  })
})

describe('playing', () => {
  it('shows the ticket until the player puts it away', async () => {
    const { user, container } = setup()
    const tab = await screen.findByRole('button', { name: 'Ticket' })
    const content = container.querySelector('#ticket')!

    expect([tab.getAttribute('aria-expanded'), content.hasAttribute('inert')]).toEqual([
      'true',
      false,
    ])

    await user.click(tab)

    expect([tab.getAttribute('aria-expanded'), content.hasAttribute('inert')]).toEqual([
      'false',
      true,
    ])

    await user.click(tab)
    expect(tab.getAttribute('aria-expanded')).toBe('true')
    await user.click(button('Server room'))
    await screen.findByRole('button', { name: /end 2: loose/ })
    expect(tab.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps the tip until it is dismissed, and can call it back', async () => {
    const { user } = setup()
    const tip = await screen.findByRole('note')

    await user.click(button('Server room'))

    ;(await screen.findByRole('button', { name: /end 2: loose/ })).focus()
    await user.keyboard('{Enter}')
    // The very same element: it has not disappeared and come back.
    expect(screen.getByRole('note')).toBe(tip)
    await user.click(button('Close tip'))
    expect(screen.queryByRole('note')).toBeNull()
    await user.click(button('Show tip'))
    expect(screen.queryByRole('note')).not.toBeNull()
  })

  it('switches the language without losing the game', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Server room' }))
    await user.selectOptions(screen.getByRole('combobox'), 'hu')
    expect(button('Szerverszoba').getAttribute('aria-current')).toBe('location')
    expect(document.documentElement.lang).toBe('hu')
  })

  it('runs commands on a computer', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
    await user.keyboard('ping 192.168.1.1{Enter}')
    await waitFor(() => expect(screen.getByRole('log').textContent).toContain('General failure'))
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await user.click(button('Back to the room'))
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('returns the focus to the prompt when the window is clicked', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    button('Back to the room').focus()
    await user.click(screen.getByText('Command Prompt'))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
  })

  it('keeps the output and the unfinished line of each computer', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.keyboard('help{Enter}ping 1')
    await user.click(button('Back to the room'))
    await user.click(button('Open-plan office'))
    await user.click(await screen.findByRole('button', { name: 'Use PC-01' }))
    expect(screen.getByRole('log').textContent).toBe('')
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await user.click(button('Back to the room'))
    await user.click(button('Secretariat'))
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    expect(screen.getByRole('log').textContent).toContain('Lists the available commands')
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('ping 1')
  })

  it('closes the computer by a click beside it, but not by a click on it', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    const dialog = screen.getByRole('dialog')
    await user.click(screen.getByText('Command Prompt'))
    // Pressed inside and released outside, as when selecting text.
    fireEvent.mouseDown(screen.getByRole('log'))
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeNull()
    // Pressed outside and released inside.
    fireEvent.mouseDown(dialog)
    fireEvent.click(screen.getByRole('log'))
    expect(screen.queryByRole('dialog')).not.toBeNull()
    await user.click(dialog)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes the computer with Esc', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows messages on the computer while it is in use, and none from before', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Close ticket' }))
    await screen.findByText(/still there/)
    await user.click(button('Use PC-02'))
    expect(screen.queryByText(/still there/)).toBeNull()
    await user.keyboard('{Enter}')

    await waitFor(() =>
      expect(screen.getByRole('dialog').textContent).toContain('Type a command first.'),
    )

    expect(screen.getAllByText('Type a command first.')).toHaveLength(1)
  })

  it('leaves a loose cable where it was dropped, also after visiting another room', async () => {
    const { user, container } = setup()
    await user.click(await screen.findByRole('button', { name: 'Server room' }))
    const loose = await screen.findByRole('button', { name: /end 2: loose/ })
    const svg = sizeScene(container)
    pointer('pointerDown', loose, { x: 0, y: 0 })
    pointer('pointerMove', svg, { x: 600, y: 460 })
    pointer('pointerUp', svg, { x: 600, y: 460 })
    await user.click(button('Secretariat'))
    await screen.findByRole('button', { name: 'Use PC-02' })
    await user.click(button('Server room'))
    const found = await screen.findByRole('button', { name: /end 2: loose/ })
    expect(found.getAttribute('transform')).toBe('translate(600 460)')
  })

  it('leaves the computer behind when the player changes rooms', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Server room'))
    await waitFor(() => expect(screen.queryByRole('log')).toBeNull())
  })

  it('does not accept a ticket that is not fixed', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Close ticket' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/still there/))
  })

  it('can be solved with the keyboard alone', async () => {
    const { user } = setup()

    await user.click(await screen.findByRole('button', { name: 'Server room' }))

    ;(await screen.findByRole('button', { name: 'Cable patch-5, end 2: loose' })).focus()
    await user.keyboard('{Enter}')
    expect(playClick).not.toHaveBeenCalled()
    button('Port 3 of IT-012, link light off').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(playClick).toHaveBeenCalledTimes(1))
    await user.click(button('Close ticket'))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Fixed!/))
  })
})
