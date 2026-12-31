import { findTicket, tickets, type Ticket } from '@netfixr/content'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { openLocalSession, type OpenSession } from './sessions/open-session.ts'

vi.mock('./sound/plug-sounds.ts', () => ({ playPlug: vi.fn() }))

vi.mock('./sound/switch-sounds.ts', () => ({
  playButton: vi.fn(),
  playRocker: vi.fn(),
  playRelay: vi.fn(),
}))

const ticket = findTicket('no-internet-secretariat')!
const powerTicket = findTicket('computer-does-not-start')!
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = ({ text }: Ticket) => button(new RegExp(`^${text.en.title}`))

const setup = (openSession: OpenSession = openLocalSession) => {
  render(<App tickets={tickets} openSession={openSession} initialLocale="en" />)
  return userEvent.setup()
}

const play = async (openSession?: OpenSession): Promise<UserEvent> => {
  const user = setup(openSession)
  await user.click(card(ticket))
  await isAt('Secretariat')
  return user
}

/** The room, and the computer in use if there is one. */
const place = (): string => {
  const room = document.querySelector('nav [aria-current]')?.textContent ?? 'tickets'
  const computer = screen.queryByRole('dialog')?.getAttribute('aria-label')
  return computer ? `${room}, ${computer}` : room
}

const isAt = (expected: string) => waitFor(() => expect(place()).toBe(expected))

/** The browser takes the step a little later. */
const step = (count: number) =>
  act(async () => {
    const arrived = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    )

    history.go(count)
    await arrived
  })

const back = () => step(-1)
const forward = () => step(1)

beforeEach(() => history.pushState(null, ''))
afterEach(cleanup)

describe('the back and forward buttons', () => {
  it('lead through the rooms and computers to the tickets, and back again', async () => {
    const user = await play()
    await user.click(button('Use PC-02'))
    await user.click(button('Server room'))
    await isAt('Server room')
    await back()
    await isAt('Secretariat, PC-02')
    await back()
    await isAt('Secretariat')
    await back()
    await isAt('tickets')
    expect(card(ticket).textContent).toContain('In progress')
    await forward()
    await isAt('Secretariat')
    await forward()
    await isAt('Secretariat, PC-02')
    await forward()
    await isAt('Server room')
  })

  it('change only the place, not the work', async () => {
    const user = await play()
    await user.click(button('Use PC-02'))
    await user.click(button('Start'))
    await user.keyboard('cmd{Enter}help{Enter}ping 1')
    await back()
    await isAt('Secretariat')
    await forward()
    await isAt('Secretariat, PC-02')
    expect(screen.getByRole('log').textContent).toContain('Lists the available commands')
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Command' }).value).toBe('ping 1')
  })

  it('do not lead to a computer again that the player has just left', async () => {
    const user = await play()
    await user.click(button('Use PC-02'))
    await user.keyboard('{Escape}')
    await isAt('Secretariat')
    // Leaving it was already a step back.
    await waitFor(() => expect(history.state).toMatchObject({ steps: 1 }))
    await user.click(button('Use PC-02'))
    await user.click(button('Server room'))
    await isAt('Server room')
    await user.click(button('Secretariat'))
    await isAt('Secretariat, PC-02')
    await user.keyboard('{Escape}')
    await isAt('Secretariat')
    await back()
    await isAt('Server room')
  })

  it('take no notice of a click on the room where the player is', async () => {
    const user = await play()
    await user.click(button('Secretariat'))
    await back()
    await isAt('tickets')
  })

  it('return from the tickets to an unfinished game', async () => {
    const user = await play()
    await user.click(button('Server room'))
    await isAt('Server room')
    await user.click(button('Tickets'))
    await isAt('tickets')
    await back()
    await isAt('Server room')
    // Over the first room, which is then not the one where the game was left.
    await step(-2)
    await isAt('tickets')
    await forward()
    await isAt('Secretariat')
  })

  it('return from a game that has not loaded, which is then left out', async () => {
    const user = setup(() => new Promise(() => undefined))
    await user.click(card(ticket))
    expect(screen.getByText('Loading…')).toBeTruthy()
    await back()
    expect(screen.queryByText('Loading…')).toBeNull()
    await forward()
    expect(card(ticket).textContent).toContain('New')
    await waitFor(() => expect(history.state).toBeNull())
  })

  it('leave out a solved game', async () => {
    const user = setup()

    await user.click(card(powerTicket))

    ;(await screen.findByRole('button', { name: /wall plug: loose/ })).focus()
    await user.keyboard('{Enter}')
    button('Outlet 1 of E1').focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('button', { name: /wall plug: Outlet 1/ })
    await user.click(button('Power button of PC-01, light off'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light on' })
    await user.click(button('Close ticket'))
    await screen.findByRole('button', { name: 'Back to the tickets' })
    // Until it is left, the player can look around in it.
    const start = place()
    await user.click(button('Server room'))
    await isAt('Server room')
    await back()
    await isAt(start)
    await user.click(button('Back to the tickets'))
    await isAt('tickets')
    await waitFor(() => expect(history.state).toBeNull())
    await forward()
    await isAt('tickets')
    await waitFor(() => expect(history.state).toBeNull())
  })

  it('leave out the games from before a reload', async () => {
    history.replaceState('the first page', '')
    const entry = { ticketId: ticket.scenario.id, roomId: 'server-room', satDown: false }
    history.pushState({ ...entry, steps: 1 }, '')
    history.pushState({ ...entry, steps: 2 }, '')
    setup()
    expect(place()).toBe('tickets')
    await waitFor(() => expect(history.state).toBe('the first page'))
  })
})

describe('a lost connection', () => {
  /** A game in which something fails once. */
  const failOnce = (method: 'view' | 'dispatch', skip: number): OpenSession => {
    return async (id) => {
      const session = await openLocalSession(id)
      const real = session[method].bind(session) as (...args: unknown[]) => Promise<never>
      let calls = 0

      const flaky = (...args: unknown[]) => {
        calls += 1
        return calls === skip + 1 ? Promise.reject(new Error('offline')) : real(...args)
      }

      return { ...session, [method]: flaky }
    }
  }

  it('leaves the player in the room, from where they can try again', async () => {
    const user = await play(failOnce('dispatch', 0))
    await user.click(button('Server room'))
    await waitFor(() => expect(screen.getByRole('status').textContent).not.toBe(''))
    expect(place()).toBe('Secretariat')
    await user.click(button('Server room'))
    await isAt('Server room')
  })

  it('does not cost the player the game that they return to', async () => {
    const openSession = vi.fn(failOnce('dispatch', 1))
    const user = await play(openSession)
    await user.click(button('Server room'))
    await isAt('Server room')
    await user.click(button('Tickets'))
    await back()
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await isAt('Server room')
    expect(openSession).toHaveBeenCalledTimes(1)
  })
})

describe('leaving the page', () => {
  it('needs a confirmation only while there is an unfinished game', async () => {
    const isAsked = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    const user = setup()
    expect(isAsked()).toBe(false)
    await user.click(card(ticket))
    await isAt('Secretariat')
    expect(isAsked()).toBe(true)
    await user.click(button('Tickets'))
    expect(isAsked()).toBe(true)
    cleanup()
    expect(isAsked()).toBe(false)
  })
})
