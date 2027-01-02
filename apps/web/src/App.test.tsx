import { findTicket, tickets, type Ticket } from '@netfixr/content'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { CLOSING_TIME, DARK_TIME, STARTING_TIME, WARM_UP_TIME } from './desktop/use-power.ts'
import { PRINT_TIMES } from './game/use-game.ts'
import { PRINTING_TIME } from './printer/use-printing.ts'
import { playPlug } from './sound/plug-sounds.ts'
import { playPrinter } from './sound/printer-sound.ts'
import { playSignal } from './sound/signal-sounds.ts'
import { playButton } from './sound/switch-sounds.ts'
import { pointer, sizeScene } from './test-support/render-room.ts'
import { openLocalSession, type OpenSession } from './sessions/open-session.ts'
import {
  isInRoom,
  openTickets,
  playTicket,
  startTicket,
  ticketInList,
} from './test-support/start-ticket.ts'

vi.mock('./sound/plug-sounds.ts', () => ({ playPlug: vi.fn() }))

vi.mock('./sound/printer-sound.ts', () => ({
  playBin: vi.fn(),
  playPrinter: vi.fn(),
  stopPrinter: vi.fn(),
}))

vi.mock('./sound/signal-sounds.ts', () => ({ playSignal: vi.fn() }))

vi.mock('./sound/switch-sounds.ts', () => ({
  playButton: vi.fn(),
  playRocker: vi.fn(),
  playRelay: vi.fn(),
}))

const ticket = findTicket('no-internet-secretariat')!
const cableTip = ticket.text.en.hints['patch-cable']!
const powerTicket = findTicket('computer-does-not-start')!
const wallTicket = findTicket('broken-wall-cable')!
const addressTicket = findTicket('wrong-ip-address')!
const printerTicket = findTicket('printer-not-found')!
const namesTicket = findTicket('no-name-resolution')!

const setup = (openSession: OpenSession = openLocalSession) => {
  const result = render(<App tickets={tickets} openSession={openSession} initialLocale="en" />)
  return { ...result, user: userEvent.setup() }
}

/** Starts a ticket, by default the one about the missing internet connection, and goes to its room. */
const play = async (chosen: Ticket = ticket) => {
  const result = setup()
  await playTicket(result.user, chosen)
  return result
}

const button = (name: string) => screen.getByRole('button', { name })

/** Sits down at a computer and opens its command line, unless that was left open. */
const openTerminal = async (user: UserEvent, device: string) => {
  await user.click(await screen.findByRole('button', { name: `Use ${device}` }))

  if (!screen.queryByRole('log')) {
    await user.click(button('Start'))
    await user.keyboard('cmd{Enter}')
  }
}

/** Lets the computers go on with turning on or off. */
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

/** From here on time passes only with `wait`. Clicks that have to be made meanwhile need no time. */
const stopTime = (): void => {
  vi.useFakeTimers()
}

afterEach(() => {
  cleanup()
  vi.mocked(playPlug).mockClear()
  vi.mocked(playButton).mockClear()
  vi.mocked(playSignal).mockClear()
  vi.useRealTimers()
  history.replaceState(null, '')
})

/** A session that arrives only when the test says so. */
const later = () => {
  const answers: { arrive: () => Promise<void>; fail: () => Promise<void> }[] = []

  const openSession: OpenSession = (id) =>
    new Promise((resolve, reject) =>
      answers.push({
        arrive: () => act(async () => resolve(await openLocalSession(id))),
        fail: () => act(async () => reject(new Error('offline'))),
      }),
    )

  return { openSession, answers }
}

describe('the beginning', () => {
  it('is in the office of the player, where a tip soon tells what to do', async () => {
    setup()
    expect(screen.getByText('Loading…')).toBeTruthy()
    await screen.findByRole('navigation')
    await isInRoom('it-office')
    expect(screen.queryByRole('note')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ticket' })).toBeNull()
    expect((await screen.findByRole('note')).textContent).toContain('tickets are waiting')
  })

  it('needs no tip when the player has already sat down', async () => {
    vi.useFakeTimers()

    try {
      setup()
      await wait(0)
      fireEvent.click(button('Use PC-04'))
      await wait(1000)
      expect(screen.queryByRole('note')).toBeNull()
      fireEvent.click(button('Tip'))
      expect(screen.getByRole('note').textContent).toContain('tickets are waiting')
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not put the tip in the place of what the player has opened meanwhile', async () => {
    vi.useFakeTimers()

    try {
      setup()
      await wait(0)
      fireEvent.click(button('Call the technician'))
      await wait(1000)
      expect(screen.queryByRole('form')).not.toBeNull()
      expect(screen.queryByRole('note')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('lets the player look around in an office without a fault', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Secretariat' }))
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    expect(button('Network: Connected')).toBeTruthy()
  })

  it('can be retried after a failure', async () => {
    const openSession = vi.fn(openLocalSession).mockRejectedValueOnce(new Error('offline'))
    const { user } = setup(openSession)
    await screen.findByRole('alert')
    await user.click(button('Try again'))
    expect(screen.queryByRole('alert')).toBeNull()
    await screen.findByRole('navigation')
    expect(openSession).toHaveBeenCalledTimes(2)
  })

  it.each(['arrive', 'fail'] as const)('may %s after the page is gone', async (event) => {
    const { openSession, answers } = later()
    const { unmount } = setup(openSession)
    history.replaceState('another page', '')
    unmount()
    await answers[0]![event]()
    expect(history.state).toBe('another page')
  })
})

describe('the tickets', () => {
  const statusOf = (item: Ticket) => ticketInList(item).querySelector('.status')!.textContent
  const program = () => within(screen.getByRole('dialog', { name: 'PC-04' }))

  it('are on the computer of the player, by level', async () => {
    const { user } = setup()
    await openTickets(user)
    expect(program().getByRole('region', { name: 'Level 1' }).textContent).toContain('New')
    expect(program().getAllByRole('listitem')).toHaveLength(tickets.length)
    expect(program().getByText('Choose a ticket from the list.')).toBeTruthy()
  })

  it('can be read before one is started, which leaves the player where they are', async () => {
    const { user } = setup()
    await openTickets(user)
    await user.click(ticketInList(powerTicket))
    const text = program().getByRole('article').textContent
    expect(text).toContain(powerTicket.text.en.description)
    expect(text).toContain('Location: Open-plan office')
    expect(text).toContain(powerTicket.text.en.briefing)
    expect(statusOf(powerTicket)).toBe('New')
    await user.click(button('Start working on it'))
    await program().findByText(/^You are working on this ticket/)
    expect(statusOf(powerTicket)).toBe('Working on it')
    await isInRoom('it-office')
    // It waits beside the room, and does not open by itself.
    await user.click(button('Back to the room'))
    expect(button('Ticket').getAttribute('aria-expanded')).toBe('false')
    await user.click(button('Open-plan office'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light off' })
    expect(button('Ticket').getAttribute('aria-expanded')).toBe('false')
  })

  it('are still there after the computer has been restarted', async () => {
    const { user } = setup()
    await openTickets(user)
    await user.click(button('Close Tickets'))
    expect(screen.queryByRole('region', { name: 'Level 1' })).toBeNull()
    await user.click(button('Tickets'))
    expect(screen.getByRole('region', { name: 'Level 1' })).toBeTruthy()
    await user.click(button('Close Tickets'))

    stopTime()

    ;['Start', 'Power', 'Restart'].forEach((item) => fireEvent.click(button(item)))
    await wait(CLOSING_TIME)
    await wait(DARK_TIME)
    await wait(STARTING_TIME)
    expect(screen.getByRole('region', { name: 'Level 1' })).toBeTruthy()
  })

  it('can wait while the player works on another one, and be started over', async () => {
    const { user } = await play()
    button('Blue cable, end 1: Port LAN of PC-02, link light off').focus()
    await user.keyboard('{Enter}')
    await user.click(button('Pull out'))

    const isLoose = () =>
      screen.queryByRole('button', { name: 'Blue cable, end 1: loose' }) !== null

    await waitFor(() => expect(isLoose()).toBe(true))

    await playTicket(user, powerTicket)
    await openTickets(user)
    expect([statusOf(ticket), statusOf(powerTicket)]).toEqual(['In progress', 'Working on it'])
    await playTicket(user, ticket)
    expect(isLoose()).toBe(true)

    await openTickets(user)
    await user.click(button('Start over'))
    const question = () => screen.queryByRole('alertdialog', { name: 'Start this ticket over?' })
    expect(document.activeElement).toBe(within(question()!).getByRole('button', { name: 'Cancel' }))
    await user.keyboard('a{Escape}')
    // Only the question is gone.
    expect([question(), document.activeElement]).toEqual([null, button('Start over')])
    expect(statusOf(ticket)).toBe('Working on it')
    await user.keyboard('{Enter}')
    await user.click(within(question()!).getByRole('button', { name: 'Start over' }))
    expect(question()).toBeNull()
    await waitFor(() => expect(statusOf(ticket)).toBe('Working on it'))
    await user.click(button('Secretariat'))
    await screen.findByRole('button', { name: 'Use PC-02' })
    expect(isLoose()).toBe(false)
  })

  it('show which one is solved, and it starts anew when it is opened again', async () => {
    const { user } = await play(powerTicket)

    ;(await screen.findByRole('button', { name: /wall plug: loose/ })).focus()
    await user.keyboard('{Enter}')
    button('Outlet 1 of E1').focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('button', { name: /wall plug: Outlet 1/ })
    expect(vi.mocked(playPlug).mock.calls).toEqual([['power', 'in']])
    await user.click(button('Power button of PC-01, light off'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light on' })
    await user.click(button('Ticket'))
    await user.click(button('Done'))
    // The player is back at the computer, where the next one can be chosen.
    await program().findByText(/^Fixed!/)
    await isInRoom('it-office')
    expect(vi.mocked(playSignal).mock.calls).toEqual([['success']])
    expect(button('Ticket').getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Back to my office' })).toBeNull()
    expect(statusOf(powerTicket)).toBe('Solved')
    await user.click(program().getByRole('region', { name: 'Level 1' }))
    expect(screen.queryByText(/^Fixed!/)).toBeNull()
    // Whoever looks around once more has a way back.
    await user.click(button('Secretariat'))
    await user.click(await screen.findByRole('button', { name: 'Back to my office' }))
    await isInRoom('it-office')
    expect(program().queryByRole('button', { name: 'Start working on it' })).toBeNull()
    // A press by mistake must not undo the solution.
    await user.click(button('Start over'))
    const question = within(screen.getByRole('alertdialog'))
    expect(question.getByText(/already solved/)).toBeTruthy()
    await user.click(question.getByRole('button', { name: 'Cancel' }))
    expect(statusOf(powerTicket)).toBe('Solved')
    await user.click(button('Start over'))
    await user.keyboard('{Shift>}{Tab}{/Shift}{Enter}')
    await program().findByText(/^You are working on this ticket/)
    await user.click(button('Open-plan office'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light off' })
  })

  it('can be closed on the computer too', async () => {
    const { user } = setup()
    await startTicket(user, ticket)
    await program().findByText(/^You are working on this ticket/)
    await user.click(program().getByRole('button', { name: 'Done' }))
    await program().findByText(/still there/)
    // A press on the message itself leaves it there.
    await user.click(program().getByText(/still there/))
    await user.click(program().getByRole('article'))
    expect(program().queryByText(/still there/)).toBeNull()
  })

  it('can be finished on the computer after a repair elsewhere', async () => {
    const { user } = await play()

    await user.click(button('Server room'))

    ;(await screen.findByRole('button', { name: 'Pink cable, end 2: loose' })).focus()
    await user.keyboard('{Enter}')
    button('Port 3 of IT-012, link light off').focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('button', { name: 'Port 3 of IT-012, link light on' })
    await user.click(button('My office'))
    await isInRoom('it-office')
    await user.click(program().getByRole('button', { name: 'Done' }))
    await program().findByText(/^Fixed!/)
    expect(statusOf(ticket)).toBe('Solved')
  })

  it('can be tried again when one could not be loaded', async () => {
    const openSession = vi.fn(openLocalSession)
    const { user } = setup(openSession)
    await openTickets(user)
    openSession.mockRejectedValueOnce(new Error('offline'))
    await startTicket(user, ticket)
    await program().findByRole('alert')
    expect(statusOf(ticket)).toBe('New')
    await user.click(button('Start working on it'))
    await program().findByText(/^You are working on this ticket/)
    expect(program().queryByRole('alert')).toBeNull()
  })

  it('do not tear the player away who has left the computer meanwhile', async () => {
    const { openSession, answers } = later()
    const { user } = setup(openSession)
    await answers[0]!.arrive()
    await startTicket(user, ticket)
    expect(program().getByRole('status').textContent).toBe('Loading…')
    await user.click(button('Server room'))
    await isInRoom('server-room')
    await answers[1]!.arrive()
    await isInRoom('server-room')
    expect(screen.queryByRole('button', { name: 'Ticket' })).toBeNull()
    await openTickets(user)
    expect(statusOf(ticket)).toBe('New')
    expect(button('Start working on it')).toBeTruthy()
  })

  it.each(['arrive', 'fail'] as const)(
    'start the last one, even if others %s later',
    async (event) => {
      const { openSession, answers } = later()
      const { user } = setup(openSession)
      await answers[0]!.arrive()
      await startTicket(user, ticket)
      await startTicket(user, powerTicket)
      await answers[2]!.arrive()
      await answers[1]![event]()
      expect([statusOf(ticket), statusOf(powerTicket)]).toEqual(['New', 'Working on it'])
      expect(screen.queryByRole('alert')).toBeNull()
    },
  )
})

describe('the tools in the office of the player', () => {
  const shelf = () => button('Toolbox and laptop bag')

  const isOpen = () =>
    [button('Tools'), shelf()].map((item) => item.getAttribute('aria-expanded')).join()

  it('are shown and put away with the toolbox and the bag', async () => {
    const { user } = setup()
    await screen.findByRole('navigation')
    expect(isOpen()).toBe('false,false')
    await user.click(shelf())
    expect(isOpen()).toBe('true,true')
    await user.click(shelf())
    expect(isOpen()).toBe('false,false')
    shelf().focus()
    await user.keyboard('{Enter}')
    expect(isOpen()).toBe('true,true')
  })

  it('are put away with a click anywhere else, but not while they are used', async () => {
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Tools' }))
    await user.click(button('Admin laptop, NB-01: take out'))
    await user.click(await screen.findByRole('button', { name: 'Admin laptop, NB-01: put away' }))
    await screen.findByRole('button', { name: 'Admin laptop, NB-01: take out' })
    expect(isOpen()).toBe('true,true')
    await user.click(button('Call the technician'))
    expect(isOpen()).toBe('false,false')
    expect(screen.queryByRole('form')).not.toBeNull()
    await user.click(button('Tools'))
    await user.click(button('Secretariat'))
    await screen.findByRole('button', { name: 'Use PC-02' })
    expect(button('Tools').getAttribute('aria-expanded')).toBe('false')
  })
})

describe('a tool in the room', () => {
  it('can be taken hold of without closing the drawer, into which it may go back', async () => {
    const { user, container } = setup()
    await user.click(await screen.findByRole('button', { name: 'Tools' }))

    for (const name of ['Admin laptop, NB-01', 'Cable tester, REMOTE', 'Spare UTP cable']) {
      await user.click(button(`${name}: take out`))
      await screen.findByRole('button', { name: `${name}: put away` })
    }

    const isOpen = () => button('Tools').getAttribute('aria-expanded')

    for (const held of [
      container.querySelector('.laptop-keyboard')!,
      container.querySelector('.room .testerRemote .body')!,
      button('Port RJ45 of REMOTE'),
      screen.getByRole('button', { name: /^Spare UTP cable, end 1/ }),
    ]) {
      fireEvent.pointerDown(held)
      fireEvent.pointerCancel(held)
      expect(isOpen()).toBe('true')
    }

    // Nobody needs it at the computer.
    await user.click(button('Use NB-01'))
    await user.click(button('Back to the room'))
    expect(isOpen()).toBe('false')
  })
})

describe('playing', () => {
  it('shows the ticket when the player opens it, until they put it away', async () => {
    const { user, container } = await play()
    const tab = await screen.findByRole('button', { name: 'Ticket' })
    const content = container.querySelector('#ticket')!

    const state = () => [tab.getAttribute('aria-expanded'), content.hasAttribute('inert')]
    expect(state()).toEqual(['false', true])
    await user.click(tab)
    expect(state()).toEqual(['true', false])
    await user.click(tab)
    expect(state()).toEqual(['false', true])
    await user.click(tab)
    expect(tab.getAttribute('aria-expanded')).toBe('true')
    await user.click(button('Server room'))
    await screen.findByRole('button', { name: /end 2: loose/ })
    expect(tab.getAttribute('aria-expanded')).toBe('true')
  })

  it('gives a tip only when it is asked for, until the player turns to something else', async () => {
    const { user } = await play()
    const ask = await screen.findByRole('button', { name: 'Tip' })
    expect([screen.queryByRole('note'), ask.getAttribute('aria-expanded')]).toEqual([null, 'false'])
    await user.click(ask)
    const tip = await screen.findByRole('note')
    await user.click(within(tip).getByText(cableTip[0]!))
    expect(screen.queryByRole('note')).not.toBeNull()
    // The same press closes it and does what it always does.
    await user.click(button('Server room'))
    expect(screen.queryByRole('note')).toBeNull()
    await screen.findByRole('button', { name: /end 2: loose/ })

    await user.click(ask)
    await user.click(await screen.findByRole('button', { name: 'Close tip' }))
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('gives the exact values only when the player asks for more, and then tells them again', async () => {
    const { user } = await play()
    await user.click(button('Tip'))
    const told = () => [...screen.getByRole('note').querySelectorAll('p')].map((p) => p.textContent)
    await waitFor(() => expect(told()).toEqual(cableTip.slice(0, 1)))
    await user.click(button('More precise tip'))
    await waitFor(() => expect(told()).toEqual(cableTip))
    expect(screen.queryByRole('button', { name: 'More precise tip' })).toBeNull()
    await waitFor(() => expect(document.activeElement?.textContent).toBe(cableTip.join('')))

    await user.click(button('Close'))
    await user.click(button('Tip'))
    await waitFor(() => expect(told()).toEqual(cableTip))
    await user.click(button('Language: English'))
    await user.click(button('Magyar'))
    await user.click(button('Tipp'))
    await waitFor(() => expect(told()).toEqual(ticket.text.hu.hints['patch-cable']))
  })

  it('shows all the tips for a click with Shift, but only during development and without counting it', async () => {
    const commands: string[] = []

    const { user } = setup(async (id) => {
      const session = await openLocalSession(id)

      return {
        ...session,
        dispatch: (command) => {
          commands.push(command.type)
          return session.dispatch(command)
        },
      }
    })

    await playTicket(user, ticket)
    const shiftClick = (name: string) => fireEvent.click(button(name), { shiftKey: true })
    const paragraphs = () => screen.getByRole('note').querySelectorAll('p')
    shiftClick('Tip')
    expect(paragraphs()).toHaveLength(Object.values(ticket.text.en.hints).flat().length)
    expect(paragraphs()[3]!.textContent).toBe(cableTip[1])

    expect(screen.getByRole('heading', { name: ticket.scenario.id })).toBeTruthy()

    expect(screen.getAllByRole('term').map(({ textContent }) => textContent)).toEqual(
      Object.keys(ticket.text.en.hints),
    )

    expect(screen.queryByRole('button', { name: 'More precise tip' })).toBeNull()
    shiftClick('Close tip')
    expect(screen.queryByRole('note')).toBeNull()
    expect(commands).not.toContain('askHint')

    // The next one is an ordinary tip again.
    await user.click(button('Tip'))
    await screen.findByRole('note')
    expect(paragraphs()).toHaveLength(1)
    await user.click(button('Close'))

    vi.stubEnv('DEV', false)

    try {
      shiftClick('Tip')
      await screen.findByRole('note')
      expect(paragraphs()).toHaveLength(1)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('gives a tip at a computer too, where Escape puts away first that and then the computer', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    expect(screen.queryByRole('button', { name: 'Call the technician' })).toBeNull()
    await user.click(button('Tip'))
    const tip = await screen.findByRole('note')
    await user.click(within(tip).getByText(cableTip[0]!))
    expect(screen.queryByRole('dialog', { name: 'PC-02' })).not.toBeNull()
    await user.keyboard('x')
    expect(screen.queryByRole('note')).not.toBeNull()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('note')).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'PC-02' })).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(button('Call the technician')).toBeTruthy()
  })

  it('tells what comes next when the player has done what the tip was about', async () => {
    const { user } = await play(powerTicket)
    const { hints } = powerTicket.text.en
    await user.click(button('Tip'))
    expect((await screen.findByRole('note')).textContent).toContain(hints['power-cable']![0])
    button('Power cable 1, wall plug: loose').focus()
    await user.keyboard('{Enter}')
    button('Outlet 1 of E1').focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('button', { name: /wall plug: Outlet 1/ })

    await user.click(button('Close tip'))
    await user.click(button('Tip'))
    const tip = await screen.findByRole('note')
    expect(tip.textContent).toContain(hints['power-button']![0])
    // There is nothing more to tell about that.
    expect(screen.queryByRole('button', { name: 'More precise tip' })).toBeNull()

    await user.click(button('Power button of PC-01, light off'))
    await screen.findByRole('button', { name: 'Power button of PC-01, light on' })
    await user.click(button('Tip'))
    expect((await screen.findByRole('note')).textContent).toContain(hints.solved![0])

    await user.click(button('Ticket'))
    await user.click(button('Done'))
    await isInRoom('it-office')
    await user.click(button('Tip'))
    expect((await screen.findByRole('note')).textContent).toContain('choose the next one')
  })

  it('opens no tip while the server cannot be reached', async () => {
    const { user } = setup(async (id) => {
      const session = await openLocalSession(id)

      return {
        ...session,
        dispatch: (command) =>
          command.type === 'askHint'
            ? Promise.reject(new Error('offline'))
            : session.dispatch(command),
      }
    })

    await playTicket(user, ticket)
    await user.click(button('Tip'))
    await screen.findByText(/^No connection to the server/)
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('tells beside the room what the player has to know for the ticket', async () => {
    const { container } = await play()
    const content = container.querySelector('#ticket')!.textContent
    expect(content).toContain(`Good to know ${ticket.text.en.briefing}`)
  })

  it.each([
    ['Tip', 'note'],
    ['Call the technician', 'form'],
  ])('has a button on the card that puts it away: %s', async (name, role) => {
    const { user } = await play()
    const opener = await screen.findByRole('button', { name })
    await user.click(opener)
    expect(screen.queryByRole(role)).not.toBeNull()
    await user.click(button('Close'))
    expect(screen.queryByRole(role)).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('switches the language without losing the game', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Server room' }))
    await user.click(button('Language: English'))
    await user.click(button('Magyar'))
    expect(button('Szerverszoba').getAttribute('aria-current')).toBe('location')
    expect(document.documentElement.lang).toBe('hu')
  })

  it('runs commands on a computer', async () => {
    const { user } = await play()
    await openTerminal(user, 'PC-02')
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
    await user.keyboard('ping 192.168.1.1{Enter}')
    await waitFor(() => expect(screen.getByRole('log').textContent).toContain('General failure'))
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await user.click(button('Back to the room'))
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('takes its time with a ping, and stops it with Ctrl+C', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Open-plan office' }))
    await openTerminal(user, 'PC-01')
    stopTime()
    const field = screen.getByRole('textbox', { name: 'Command' })
    const replies = () => screen.getByRole('log').textContent.match(/Reply from/g)?.length

    const enter = async (value: string) => {
      fireEvent.change(field, { target: { value } })
      fireEvent.submit(field)
      await wait(0)
    }

    await enter('ping -t 192.168.1.1')
    expect(replies()).toBe(1)
    await wait(1000)
    await wait(1000)
    expect(replies()).toBe(3)
    await enter('help')
    expect(screen.getByRole('dialog').textContent).toContain('Stop it with Ctrl+C')
    fireEvent.keyDown(field, { key: 'c', ctrlKey: true })
    await wait(0)
    expect(screen.getByRole('log').textContent).toContain('Sent = 3, Received = 3')
    await wait(5000)
    expect(replies()).toBe(3)
  })

  it('shows a computer that is off, but no command line', async () => {
    const { user } = await play()
    await screen.findByRole('navigation')
    stopTime()
    fireEvent.click(button('Power button of PC-02, light on'))
    await wait(CLOSING_TIME)
    vi.useRealTimers()
    await user.click(button('Use PC-02'))
    expect(screen.getByRole('dialog').textContent).toContain('No signal')
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('sets up the printer on its own screen, which stays dark without power', async () => {
    const { user } = await play()
    const printer = await screen.findByRole('button', { name: 'Use PRN-01' })
    expect(printer.textContent).toBe('Ready192.168.1.30')
    fireEvent.keyDown(printer, { key: 'a' })
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.keyDown(printer, { key: 'Enter' })
    await user.click(button('Network settings'))
    const field = screen.getByRole('textbox', { name: 'IP address' })
    await user.type(field, '9')
    await user.click(button('Save'))

    await waitFor(() =>
      expect(screen.getAllByRole('status').at(-1)?.textContent).toMatch(/IP address is not valid/),
    )

    await user.clear(field)
    await user.type(field, '192.168.1.31')
    await user.click(button('Save'))
    await waitFor(() => expect(printer.textContent).toBe('Ready192.168.1.31'))
    await user.click(button('Back to the room'))
    stopTime()
    fireEvent.click(button('Power button of PRN-01, light on'))
    expect(printer.textContent).toBe('Shutting down')
    await wait(CLOSING_TIME)
    expect(printer.textContent).toBe('')
    fireEvent.click(printer)
    expect(screen.getByRole('dialog', { name: 'PRN-01' }).textContent).toBe('PRN-01')
  })

  it('prints a page that can be thrown away, on a printer that was removed and added again', async () => {
    const { user } = await play(printerTicket)
    const openPrinters = () => user.keyboard('print{Enter}')
    const page = () => document.querySelector('.printed-page')?.textContent
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Start'))
    await openPrinters()
    const monitor = within(screen.getByRole('dialog', { name: 'PC-02' }))
    expect(monitor.getByText(/^Network printer/).textContent).toContain('Offline')
    await user.click(monitor.getByRole('button', { name: 'Remove the printer' }))
    await user.click(await monitor.findByRole('button', { name: 'Add a printer' }))
    await user.keyboard('192.168.1.103{Enter}')
    const print = await monitor.findByRole('button', { name: 'Print test page' })
    expect(monitor.getByText(/^Network printer/).textContent).toContain('Ready')
    const queue = () => monitor.getByText(/print queue/).textContent
    stopTime()
    fireEvent.click(print)
    await wait(0)
    expect([queue(), page()]).toEqual([expect.stringContaining('queue: 1'), undefined])
    await wait(PRINT_TIMES.sendingPage)
    expect([queue(), page()]).toEqual([expect.stringContaining('queue: 0'), 'Test pagePC-02'])
    expect(playPrinter).toHaveBeenCalledOnce()
    fireEvent.click(button('Back to the room'))
    const printer = button('Use PRN-01')
    expect(printer.textContent).toBe('Printing…192.168.1.103')
    fireEvent.click(printer)
    const heading = () => screen.getByRole('heading', { name: /^(Printing…|Ready)$/ }).textContent
    expect(heading()).toBe('Printing…')
    await wait(PRINTING_TIME)
    expect([heading(), printer.textContent]).toEqual(['Ready', 'Ready192.168.1.103'])
    fireEvent.click(button('Back to the room'))
    fireEvent.click(button('Throw away the printed pages, PC-02 on top'))
    await wait(0)
    expect(page()).toBeUndefined()
  })

  it('shows the printer on a computer as offline until it is warm', async () => {
    const { user } = await play(namesTicket)
    await user.click(button('Secretariat'))
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Start'))
    await user.keyboard('print{Enter}')
    await user.click(button('Back to the room'))
    // As it is seen on the monitor in the room.
    const status = () => screen.getByText(/^Network printer/).textContent
    expect(status()).toBe('Network printer: Ready')
    stopTime()
    fireEvent.click(button('Power button of PRN-01, light on'))
    await wait(CLOSING_TIME)
    fireEvent.click(button('Power button of PRN-01, light off'))
    await wait(0)
    await wait(DARK_TIME + WARM_UP_TIME - 100)

    expect([status(), screen.getByText('Starting…')]).toEqual([
      'Network printer: Offline',
      expect.anything(),
    ])

    await wait(200)
    expect([status(), screen.queryByText('Starting…')]).toEqual(['Network printer: Ready', null])
  })

  it('lets the printer warm up before it can be used', async () => {
    await play()
    const printer = await screen.findByRole('button', { name: 'Use PRN-01' })
    stopTime()
    fireEvent.click(button('Power button of PRN-01, light on'))
    await wait(CLOSING_TIME)
    fireEvent.click(button('Power button of PRN-01, light off'))
    await wait(0)
    fireEvent.click(printer)
    const dialog = screen.getByRole('dialog', { name: 'PRN-01' })
    expect([dialog.textContent, printer.textContent]).toEqual(['PRN-01', ''])
    await wait(DARK_TIME)
    expect([dialog.textContent, printer.textContent]).toEqual(['Starting…PRN-01', 'Starting…'])
    await wait(WARM_UP_TIME)
    expect(printer.textContent).toBe('Ready192.168.1.30')
    expect(button('Network settings')).toBeTruthy()
  })

  it('sets up the router in the browser of a computer', async () => {
    const { user } = await play()
    await screen.findByRole('navigation')
    await user.click(button('Open-plan office'))
    await user.click(await screen.findByRole('button', { name: 'Use PC-01' }))
    await user.click(button('Start'))
    await user.click(button('Web Browser'))
    await user.keyboard('192.168.1.1{Enter}')
    const monitor = within(screen.getByRole('dialog', { name: 'PC-01' }))
    await user.click(await monitor.findByRole('checkbox'))
    await user.click(monitor.getByRole('button', { name: 'Save' }))
    await monitor.findByText('The settings have been saved.')
    expect(monitor.getByRole<HTMLInputElement>('checkbox').checked).toBe(true)
  })

  it('sets up the router without a computer', async () => {
    const { user, container } = await play()
    await user.click(button('Server room'))
    await isInRoom('server-room')
    await user.click(container.querySelector('.rack-device.router .body')!)
    const monitor = within(await screen.findByRole('dialog', { name: 'IT-013' }))
    const address = monitor.getByLabelText<HTMLInputElement>('IP address of the router')
    await user.clear(address)
    await user.type(address, '192.168.1.2')
    await user.click(monitor.getByRole('button', { name: 'Save' }))
    await monitor.findByText('The settings have been saved.')
    expect(address.value).toBe('192.168.1.2')
    await user.click(button('Back to the room'))
    await user.click(button('Rear of the rack'))

    fireEvent.keyDown(container.querySelector('[data-cable="power-5"][data-end="1"]')!, {
      key: 'Enter',
    })

    await user.click(button('Pull out'))
    await user.click(container.querySelector('.rack-device.router .body')!)
    await screen.findByText('The computer is not running.')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('returns the focus to the prompt when the output is clicked', async () => {
    const { user } = await play()
    await openTerminal(user, 'PC-02')
    button('Back to the room').focus()
    await user.click(screen.getByRole('log'))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Command' }))
  })

  it('keeps the output and the unfinished line of each computer', async () => {
    const { user } = await play()
    await openTerminal(user, 'PC-02')
    await user.keyboard('help{Enter}ping 1')
    await user.click(button('Back to the room'))
    await user.click(button('Open-plan office'))
    await openTerminal(user, 'PC-01')
    expect(screen.getByRole('log').textContent).toBe('')
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await user.click(button('Back to the room'))
    await user.click(button('Secretariat'))
    await openTerminal(user, 'PC-02')
    expect(screen.getByRole('log').textContent).toContain('Lists the available commands')
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('ping 1')
  })

  it('closes the computer by a click beside it, but not by a click on it', async () => {
    const { user } = await play()
    await openTerminal(user, 'PC-02')
    const dialog = screen.getByRole('dialog').parentElement!
    await user.click(screen.getByRole('heading', { name: 'Command Prompt' }))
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
    await openTerminal(user, 'PC-02')
    await user.click(button('Start'))
    await user.keyboard('a{Escape}')
    // The first one was for the menu.
    expect(screen.queryByRole('dialog', { name: 'PC-02' })).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows messages on the computer while it is in use, and none from before', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Done' }))
    await screen.findByText(/still there/)
    await openTerminal(user, 'PC-02')
    expect(screen.queryByText(/still there/)).toBeNull()
    await user.keyboard('{Enter}ping -t 192.168.1.1{Enter}')
    await waitFor(() => expect(screen.getByRole('log').textContent).toContain('General failure'))
    // The empty line has brought another prompt, and no message.
    expect(screen.getByRole('log').textContent).toMatch(/^C:\\>\s*C:\\>ping/)
    expect(screen.queryByText(/still running/)).toBeNull()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(screen.getByRole('dialog').textContent).toContain('still running'))
    expect(screen.getAllByText(/still running/)).toHaveLength(1)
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
    expect(found.getAttribute('transform')).toBe('translate(600 460) scale(1)')
  })

  it('makes a sound when a cable is pulled out', async () => {
    const { user } = await play()

    ;(await screen.findByRole('button', { name: /^Blue cable, end 1: Port LAN/ })).focus()
    await user.keyboard('{Enter}')
    await user.click(button('Pull out'))
    expect(vi.mocked(playPlug).mock.calls).toEqual([['patch', 'out']])
  })

  it('keeps the computer of each room open while the player is in another one', async () => {
    const { user } = await play()
    const inUse = () => screen.queryByRole('dialog')?.getAttribute('aria-label')
    await openTerminal(user, 'PC-02')
    await user.keyboard('ping 1')
    await user.click(button('Open-plan office'))
    await waitFor(() => expect(inUse()).toBeUndefined())
    await user.click(button('Use PC-01'))
    expect(inUse()).toBe('PC-01')
    await user.click(button('Secretariat'))
    await waitFor(() => expect(inUse()).toBe('PC-02'))
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Command' }).value).toBe('ping 1')
    await user.click(button('Back to the room'))
    await user.click(button('Open-plan office'))
    await waitFor(() => expect(inUse()).toBe('PC-01'))
    await user.click(button('Secretariat'))
    await waitFor(() => expect(inUse()).toBeUndefined())
  })

  it('keeps half typed settings while the player looks at another computer', async () => {
    const { user } = await play()
    const address = () => screen.queryByRole<HTMLInputElement>('textbox', { name: 'IP address' })
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Start'))
    await user.keyboard('ethernet{Enter}')
    await user.click(button('Edit IP assignment'))
    await user.keyboard('99')
    await user.click(button('Server room'))
    await waitFor(() => expect(address()).toBeNull())
    await user.click(button('Secretariat'))
    await waitFor(() => expect(address()?.value).toBe('192.168.1.2299'))
  })

  it('gives the focus back to the monitor in the room, and lets nothing else be used', async () => {
    const { user, container } = await play()
    const behind = () => container.querySelector('.behind')!.hasAttribute('inert')
    const monitor = await screen.findByRole('button', { name: 'Use PC-02' })
    monitor.focus()
    await user.keyboard('{Enter}')
    expect([behind(), document.activeElement]).toEqual([true, screen.getByRole('dialog')])
    await user.click(button('Back to the room'))
    expect([behind(), document.activeElement]).toEqual([false, monitor])
  })

  it('does not accept a ticket that is not fixed', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Done' }))
    const message = await screen.findByText(/still there/)
    expect(message.className).toBe('notice')
    expect(playSignal).not.toHaveBeenCalled()
    await user.click(screen.getByRole('main'))
    expect(screen.queryByText(/still there/)).toBeNull()
    await isInRoom('secretariat')
  })

  it('shows, tells and lets hear that a plug is refused', async () => {
    const { user, container } = await play()

    await user.click(button('Server room'))

    ;(await screen.findByRole('button', { name: 'Pink cable, end 2: loose' })).focus()
    await user.keyboard('{Enter}')
    screen.getByRole('button', { name: /^Port 1 of IT-012/ }).focus()
    await user.keyboard('{Enter}')
    await screen.findByText(/already a cable/)
    expect(container.querySelectorAll('.refusal')).toHaveLength(1)
    expect(vi.mocked(playSignal).mock.calls).toEqual([['mistake']])
    await user.click(screen.getByRole('main'))
    expect(screen.queryByText(/already a cable/)).toBeNull()
    expect(container.querySelector('.refusal')).toBeNull()
  })

  it('has buttons that can be pressed in vain, without a message', async () => {
    const { user } = await play(powerTicket)
    await user.click(await screen.findByRole('button', { name: /^Power button of PC-01/ }))
    await waitFor(() => expect(playButton).toHaveBeenCalledOnce())
    expect(screen.getByRole('status').textContent).toBe('')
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
    await user.click(button('Done'))
    await screen.findByText(/^Fixed!/)
  })

  it('is solved by a technician, who has to be told what is wrong', async () => {
    const { user } = await play(wallTicket)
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
    expect(message.className).toBe('notice good')
    await user.click(button('Done'))
    await screen.findByText(/^Fixed!/)
  })

  it('is solved by setting a free address of the office', async () => {
    const { user } = await play(addressTicket)
    await user.click(await screen.findByRole('button', { name: 'Use PC-02' }))
    await user.click(button('Network: No internet access'))
    await user.click(button('Network and internet settings'))
    await user.click(screen.getByRole('button', { name: /^Ethernet/ }))

    const save = async (ip: string) => {
      for (const [name, value] of [
        ['IP address', ip],
        ['Gateway', '192.168.1.1'],
      ] as const) {
        const field = screen.getByRole('textbox', { name })
        await user.clear(field)
        await user.type(field, value)
      }

      await user.click(button('Save'))
    }

    await user.click(button('Edit IP assignment'))
    await save('192.168.1')
    await screen.findByText(/IP address is not valid/)
    await save('192.168.1.21')
    await screen.findByRole('button', { name: 'Network: IP address conflict' })
    expect(screen.queryByText(/is not valid/)).toBeNull()
    await user.click(button('Edit IP assignment'))
    await save('192.168.1.22')
    await screen.findByRole('button', { name: 'Network: Connected' })
    await user.click(button('Back to the room'))
    await user.click(button('Done'))
    await screen.findByText(/^Fixed!/)
  })

  it('is solved by correcting the DNS server in a file on Linux', async () => {
    const { user } = await play(namesTicket)
    await user.click(await screen.findByRole('button', { name: 'Use PC-05' }))
    await user.click(button('Terminal'))
    await user.keyboard('ping example.com{Enter}')
    const log = () => screen.getByRole('log').textContent
    await waitFor(() => expect(log()).toContain('Temporary failure in name resolution'))
    await user.keyboard('sudo nano /etc/resolv.conf{Enter}')
    const text = await screen.findByRole('textbox', { name: 'Text of /etc/resolv.conf' })
    await user.clear(text)
    await user.type(text, 'nameserver 192.168.1.1{Control>}x{/Control}y{Enter}')
    await screen.findByRole('log')
    expect(button('System menu, network: Connected')).toBeTruthy()
    await user.click(button('System menu, network: Connected'))
    await user.click(button('Restart'))
    expect(screen.getByRole('dialog', { name: 'PC-05' }).textContent).toContain('Restarting')
    await user.click(button('Back to the room'))
    await user.click(button('Done'))
    await screen.findByText(/^Fixed!/)
  })

  it('shows on the monitor in the room what is on the screen', async () => {
    const { user, container } = await play()
    await openTerminal(user, 'PC-02')
    await user.keyboard('help{Enter}')
    await user.click(button('Back to the room'))
    const picture = container.querySelector('.monitor-pictures')!
    expect(picture.textContent).toContain('Lists the available commands')
    // It cannot be used from there.
    expect(picture.hasAttribute('inert')).toBe(true)
    expect(screen.queryByRole('log')).toBeNull()
  })

  it('restarts a computer, which then has an empty desktop, and shuts it down', async () => {
    const { user, container } = await play()
    await openTerminal(user, 'PC-02')
    const dialog = screen.getByRole('dialog')
    const picture = () => container.querySelector('.monitor-pictures')!.textContent
    stopTime()

    const choose = (name: string) =>
      ['Start', 'Power', name].forEach((item) => fireEvent.click(button(item)))

    choose('Restart')
    expect([dialog.textContent, picture()]).toEqual(['RestartingPC-02', 'Restarting'])
    await wait(CLOSING_TIME)
    expect([dialog.textContent, picture()]).toEqual(['PC-02', ''])
    await wait(DARK_TIME)
    expect([dialog.textContent, picture()]).toEqual(['Starting…PC-02', 'Starting…'])
    await wait(STARTING_TIME)
    expect(screen.queryByRole('log')).toBeNull()
    choose('Shut down')
    expect(picture()).toBe('Shutting down')
    await wait(CLOSING_TIME)
    expect(dialog.textContent).toContain('No signal')
    expect(playButton).not.toHaveBeenCalled()
  })

  it('shuts a computer down with its button, but turns it off at once while it starts', async () => {
    await play()
    await screen.findByRole('navigation')
    stopTime()
    const press = () => fireEvent.click(button(isOn() ? on : off))
    const [on, off] = ['Power button of PC-02, light on', 'Power button of PC-02, light off']
    const isOn = () => screen.queryByRole('button', { name: on }) !== null
    press()
    await wait(CLOSING_TIME - 500)
    // Impatience does not help.
    press()
    expect(isOn()).toBe(true)
    await wait(500)
    expect(isOn()).toBe(false)
    press()
    await wait(100)
    expect(isOn()).toBe(true)
    press()
    await wait(100)
    expect(isOn()).toBe(false)
    press()
    await wait(DARK_TIME + 100)
    press()
    await wait(100)
    expect(isOn()).toBe(false)
    expect(playButton).toHaveBeenCalledTimes(6)
  })

  it('completes the shutdown when the player leaves the room', async () => {
    await play()
    await screen.findByRole('navigation')
    stopTime()
    fireEvent.click(button('Power button of PC-02, light on'))
    fireEvent.click(button('Server room'))
    await wait(0)
    expect(button('Server room').getAttribute('aria-current')).toBe('location')
    fireEvent.click(button('Secretariat'))
    await wait(0)
    expect(button('Power button of PC-02, light off')).toBeTruthy()
  })

  it('leaves the windows of a computer as they were', async () => {
    const { user } = await play()
    await openTerminal(user, 'PC-02')
    await user.click(button('Start'))
    await user.click(button('Settings'))
    await user.click(button('Back to the room'))
    await user.click(button('Use PC-02'))

    expect(screen.getAllByRole('region').map((item) => item.className)).toEqual([
      'window settings active',
      'window terminal',
    ])

    expect(document.activeElement).not.toBe(screen.getByRole('textbox', { name: 'Command' }))
  })

  it('lets the player choose among the lines of the room', async () => {
    const { user } = await play()
    await user.click(await screen.findByRole('button', { name: 'Call the technician' }))
    const lines = () => within(screen.getByRole('group', { name: /line/ })).getAllByRole('radio')
    expect(lines()).toHaveLength(2)
    await user.click(lines()[0]!)
    // A click anywhere else puts the form away, and nothing is left in it.
    await user.click(button('Server room'))
    expect(screen.queryByRole('form')).toBeNull()
    await screen.findByRole('button', { name: /end 2: loose/ })
    await user.click(button('Call the technician'))
    expect(lines()).toHaveLength(8)
    await user.click(lines()[0]!)
    await user.click(button('Call the technician'))
    await user.click(button('Call the technician'))
    expect(lines().some((line) => (line as HTMLInputElement).checked)).toBe(false)
    // The tip takes its place, and the other way round.
    await user.click(button('Tip'))
    await screen.findByRole('note')
    expect(screen.queryByRole('form')).toBeNull()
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
