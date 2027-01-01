import { findTicket, tickets } from '@netfixr/content'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { openLocalSession, type OpenSession } from './sessions/open-session.ts'
import { isStarted, openTickets, playTicket, startTicket } from './test-support/start-ticket.ts'

vi.mock('./sound/plug-sounds.ts', () => ({ playPlug: vi.fn() }))

vi.mock('./sound/switch-sounds.ts', () => ({
  playButton: vi.fn(),
  playRocker: vi.fn(),
  playRelay: vi.fn(),
}))

const ticket = findTicket('no-internet-secretariat')!
const powerTicket = findTicket('computer-does-not-start')!
const button = (name: string | RegExp) => screen.getByRole('button', { name })

const setup = (openSession: OpenSession = openLocalSession) => {
  render(<App tickets={tickets} openSession={openSession} initialLocale="en" />)
  return userEvent.setup()
}

const play = async (openSession?: OpenSession): Promise<UserEvent> => {
  const user = setup(openSession)
  await playTicket(user, ticket)
  return user
}

/** The room, and the computer in use if there is one. */
const place = (): string => {
  const current = document.querySelector('nav [aria-current="location"]')
  const room = current?.getAttribute('aria-label') ?? current?.textContent
  const computer = screen.queryByRole('dialog')?.getAttribute('aria-label')
  return computer ? `${room}, ${computer}` : `${room}`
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
  it('lead through the rooms and computers to the office of the player, and back again', async () => {
    const user = await play()
    await user.click(button('Use PC-02'))
    await user.click(button('Server room'))
    await isAt('Server room')

    const places = ['Secretariat, PC-02', 'Secretariat', 'My office, PC-04', 'My office']

    for (const expected of places) {
      await back()
      await isAt(expected)
    }

    for (const expected of [...places.slice(0, -1).reverse(), 'Server room']) {
      await forward()
      await isAt(expected)
    }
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
    await waitFor(() => expect(history.state).toMatchObject({ satDown: false }))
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
    await isAt('My office, PC-04')
  })

  it('stay with the ticket that was started last', async () => {
    const user = await play()
    await user.click(button('Server room'))
    await isAt('Server room')
    await openTickets(user)
    await startTicket(user, powerTicket)
    await isStarted()
    await user.click(button('Ticket'))
    await back()
    await isAt('Server room')
    await back()
    await isAt('Secretariat')
    await user.click(button('Ticket'))
    expect(screen.getByRole('heading', { name: powerTicket.text.en.title })).toBeTruthy()
  })

  it('begin anew after a reload, and still know the rooms from before', async () => {
    history.replaceState('another page', '')
    history.pushState({ roomId: 'server-room', satDown: false }, '')
    history.pushState({ roomId: 'secretariat', computerId: 'pc-02', satDown: true }, '')
    setup()
    await isAt('My office')
    expect(history.state).toEqual({ roomId: 'it-office', satDown: false })
    await back()
    await isAt('Server room')
    await back()
    await isAt('Server room')
  })
})

describe('a lost connection', () => {
  /** In every game the same call fails once. */
  const failOnce = (skip: number): OpenSession => {
    return async (id) => {
      const session = await openLocalSession(id)
      let calls = 0

      return {
        ...session,
        dispatch: (command) => {
          calls += 1
          return calls === skip + 1
            ? Promise.reject(new Error('offline'))
            : session.dispatch(command)
        },
      }
    }
  }

  it('leaves the player in the room, from where they can try again', async () => {
    const user = await play(failOnce(1))
    await user.click(button('Server room'))
    await waitFor(() => expect(screen.getByRole('status').textContent).not.toBe(''))
    expect(place()).toBe('Secretariat')
    await user.click(button('Server room'))
    await isAt('Server room')
  })

  it('does not cost the player the ticket that they return to', async () => {
    const openSession = vi.fn(failOnce(2))
    const user = await play(openSession)
    await startTicket(user, powerTicket)
    await isStarted()
    await startTicket(user, ticket)
    await screen.findByRole('alert')
    await user.click(button('Continue'))
    await isStarted()
    // One for each ticket, and the one from the beginning.
    expect(openSession).toHaveBeenCalledTimes(3)
  })
})

describe('leaving the page', () => {
  it('needs a confirmation only while there is an unfinished game', async () => {
    const isAsked = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    const user = setup()
    await isAt('My office')
    expect(isAsked()).toBe(false)
    await playTicket(user, ticket)
    expect(isAsked()).toBe(true)
    cleanup()
    expect(isAsked()).toBe(false)
  })
})
