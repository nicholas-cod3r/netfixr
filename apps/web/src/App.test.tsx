import { tickets, type Ticket } from '@netfixr/content'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { playPlug } from './sound/plug-sounds.ts'
import { pointer, sizeScene } from './test-support/render-room.ts'
import { openLocalSession, type OpenSession } from './sessions/open-session.ts'

vi.mock('./sound/plug-sounds.ts', () => ({ playPlug: vi.fn() }))

const [ticket, powerTicket, wallTicket] = tickets as [Ticket, Ticket, Ticket]

const setup = (openSession: OpenSession = openLocalSession) => {
  const result = render(<App tickets={tickets} openSession={openSession} initialLocale="en" />)
  return { ...result, user: userEvent.setup() }
}

const card = ({ text }: Ticket) =>
  screen.getByRole('button', { name: new RegExp(`^${text.en.title}`) })

/** Starts the first ticket. */
const play = async (openSession?: OpenSession) => {
  const result = setup(openSession)
  await result.user.click(card(ticket))
  return result
}

const button = (name: string) => screen.getByRole('button', { name })

afterEach(() => {
  cleanup()
  vi.mocked(playPlug).mockClear()
})

describe('starting a ticket', () => {
  const heading = (name: string) => screen.findByRole('heading', { name })

  it('offers the tickets by level', () => {
    setup()
    expect(screen.getByRole('region', { name: 'Level 1' }).textContent).toContain('New')
    expect(screen.getAllByRole('listitem')).toHaveLength(tickets.length)
    expect(screen.queryByRole('button', { name: 'Tickets' })).toBeNull()
  })

  it('opens the ticket that was chosen', async () => {
    const { user } = setup()
    await user.click(card(powerTicket))
    expect(await heading(powerTicket.text.en.title)).toBeTruthy()
  })

  it('shows that it is loading, then the ticket', async () => {
    setup()
    fireEvent.click(card(ticket))
    expect(screen.getByText('Loading…')).toBeTruthy()
    expect(await heading(ticket.text.en.title)).toBeTruthy()
  })

  it('can be retried after a failure', async () => {
    const openSession = vi.fn(openLocalSession).mockRejectedValueOnce(new Error('offline'))
    const { user } = await play(openSession)
    await screen.findByRole('alert')
    await user.click(button('Try again'))
    expect(await heading(ticket.text.en.title)).toBeTruthy()
    expect(openSession).toHaveBeenCalledTimes(2)
  })

  it('ignores a session that arrives after the player has gone back', async () => {
    let arrive = (): void => undefined

    const { user } = await play(
      (id) => new Promise((resolve) => (arrive = () => resolve(openLocalSession(id)))),
    )

    await user.click(button('Tickets'))
    arrive()
    await openLocalSession(ticket.scenario.id)
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(card(ticket).textContent).toContain('New')
  })
})

describe('returning to the tickets', () => {
  const isIn = (room: string) =>
    waitFor(() => expect(button(room).getAttribute('aria-current')).toBe('location'))

  it('keeps an unfinished game, which can also be started over', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Server room' }))
    await isIn('Server room')
    await user.click(button('Tickets'))
    expect(card(ticket).textContent).toContain('In progress')
    expect(card(powerTicket).textContent).toContain('New')
    await user.click(card(ticket))
    await screen.findByRole('navigation')
    await isIn('Server room')
    await user.click(button('Tickets'))
    await user.click(button('Start over'))
    await screen.findByRole('navigation')
    await isIn('Secretariat')
  })

  it('marks a solved ticket, which starts anew when opened again', async () => {
    const { user } = setup()

    await user.click(card(powerTicket))

    ;(await screen.findByRole('button', { name: /wall plug: loose/ })).focus()
    await user.keyboard('{Enter}')
    button('Outlet 1 of E1').focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('button', { name: /wall plug: Outlet 1/ })
    expect(vi.mocked(playPlug).mock.calls).toEqual([['power', 'in']])
    await user.click(button('Power button of PC-01, light off'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light on' })
    await user.click(button('Close ticket'))
    await user.click(await screen.findByRole('button', { name: 'Back to the tickets' }))
    expect(card(powerTicket).textContent).toContain('Solved')
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
    await user.click(card(powerTicket))
    await screen.findByRole('button', { name: 'Power button of PC-01, light off' })
    await user.click(button('Tickets'))
    expect(card(powerTicket).textContent).toContain('In progress')
  })
})

describe('playing', () => {
  it('shows the ticket until the player puts it away', async () => {
    const { user, container } = await play()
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

  it('gives a tip only when it is asked for, and keeps it until it is dismissed', async () => {
    const { user } = await play()
    const ask = await screen.findByRole('button', { name: 'Tip' })
    expect([screen.queryByRole('note'), ask.getAttribute('aria-expanded')]).toEqual([null, 'false'])
    await user.click(ask)
    const tip = screen.getByRole('note')
    expect(tip.textContent).toContain(ticket.text.en.hint)

    await user.click(button('Server room'))

    ;(await screen.findByRole('button', { name: /end 2: loose/ })).focus()
    await user.keyboard('{Enter}')
    // The very same element: it has not disappeared and come back.
    expect(screen.getByRole('note')).toBe(tip)
    await user.click(button('Close tip'))
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('switches the language without losing the game', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Server room' }))
    await user.selectOptions(screen.getByRole('combobox'), 'hu')
    expect(button('Szerverszoba').getAttribute('aria-current')).toBe('location')
    expect(document.documentElement.lang).toBe('hu')
  })

  it('runs commands on a computer', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
    await user.keyboard('ping 192.168.1.1{Enter}')
    await waitFor(() => expect(screen.getByRole('log').textContent).toContain('General failure'))
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await user.click(button('Back to the room'))
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('shows a computer that is off, but no command line', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: /^Power button of PC-02/ }))
    await screen.findByRole('button', { name: 'Power button of PC-02, light off' })
    await user.click(button('Use PC-02'))
    expect(screen.getByRole('dialog').textContent).toContain('No signal')
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('returns the focus to the prompt when the window is clicked', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    button('Back to the room').focus()
    await user.click(screen.getByText('Command Prompt'))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
  })

  it('keeps the output and the unfinished line of each computer', async () => {
    const { user } = await play()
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
    const { user } = await play()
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
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows messages on the computer while it is in use, and none from before', async () => {
    const { user } = await play()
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
    const { user, container } = await play()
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

  it('makes a sound when a cable is pulled out', async () => {
    const { user } = await play()

    ;(await screen.findByRole('button', { name: /^Blue cable, end 1: Port LAN/ })).focus()
    await user.keyboard('{Enter}')
    await user.click(button('Pull out'))
    expect(vi.mocked(playPlug).mock.calls).toEqual([['patch', 'out']])
  })

  it('leaves the computer behind when the player changes rooms', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Server room'))
    await waitFor(() => expect(screen.queryByRole('log')).toBeNull())
  })

  it('does not accept a ticket that is not fixed', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Close ticket' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/still there/))
  })

  it('can be solved with the keyboard alone', async () => {
    const { user } = await play()

    await user.click(await screen.findByRole('button', { name: 'Server room' }))

    ;(await screen.findByRole('button', { name: 'Pink cable, end 2: loose' })).focus()
    await user.keyboard('{Enter}')
    expect(playPlug).not.toHaveBeenCalled()
    button('Port 3 of IT-012, link light off').focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(vi.mocked(playPlug).mock.calls).toEqual([['patch', 'in']]))
    await user.click(button('Close ticket'))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Fixed!/))
  })

  it('is solved by a technician, who has to be told what is wrong', async () => {
    const { user } = setup()
    await user.click(card(wallTicket))
    const radio = (name: string) => screen.getByRole('radio', { name })

    const order = async (line: string, fault: string) => {
      await user.click(await screen.findByRole('button', { name: 'Call the technician' }))
      const submit = screen.getByRole<HTMLButtonElement>('button', { name: 'Request the repair' })
      await user.click(radio(line))
      expect(submit.disabled).toBe(true)
      // Not even by other means than the button.
      fireEvent.submit(screen.getByRole('form'))
      expect(screen.queryByRole('form')).not.toBeNull()
      await user.click(radio(fault))
      await user.click(submit)
      expect(screen.queryByRole('form')).toBeNull()
    }

    await order('W2', 'Broken wire')
    await screen.findByText(/did not find that fault/)
    await order('W1', 'Broken wire')
    const message = await screen.findByText(/has replaced the damaged cable/)
    expect(message.className).toBe('toast good')
    await user.click(button('Close ticket'))
    await screen.findByText(/^Fixed!/)
  })

  it('lets the player choose among the lines of the room', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Call the technician' }))
    const lines = () => within(screen.getByRole('group', { name: /line/ })).getAllByRole('radio')
    expect(lines()).toHaveLength(2)
    await user.click(button('Server room'))
    await waitFor(() => expect(lines()).toHaveLength(8))
    // The tip takes its place, and the other way round.
    await user.click(button('Tip'))
    expect([screen.queryByRole('form'), screen.queryByRole('note') !== null]).toEqual([null, true])
    await user.click(button('Call the technician'))
    expect([screen.queryByRole('form') !== null, screen.queryByRole('note')]).toEqual([true, null])
    await user.click(button('Call the technician'))
    expect(screen.queryByRole('form')).toBeNull()
  })

  it('keeps the spare cable in the bag until it is needed', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Tools' }))
    await user.click(button('Spare UTP cable: take out'))
    expect(await screen.findAllByRole('button', { name: /^Spare UTP cable, end/ })).toHaveLength(2)
    await user.click(button('Spare UTP cable: put away'))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Spare UTP cable, end/ })).toBeNull(),
    )
  })

  it('lets the player take the cable tester out and put it away', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Tools' }))
    await user.click(button('Cable tester, MASTER: take out'))
    expect(await screen.findByRole('img', { name: 'Lamps of MASTER, lit: none' })).toBeTruthy()
    await user.click(button('Cable tester, MASTER: put away'))
    await waitFor(() => expect(screen.queryByRole('img', { name: /^Lamps/ })).toBeNull())
  })
})
