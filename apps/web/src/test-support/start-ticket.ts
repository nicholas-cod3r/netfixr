import { office, type Ticket } from '@netfixr/content'
import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect } from 'vitest'
import { messages } from '../i18n/messages.ts'

const t = messages.en

/** In the list on the player's own computer. */
export const ticketInList = ({ text }: Ticket): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${text.en.title}`) })

export const isInRoom = (roomId: string): Promise<void> =>
  waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: office.roomNames.en[roomId]! })
        .getAttribute('aria-current'),
    ).toBe('location'),
  )

/** Sits down at the player's own computer, unless that is already in use. */
export const openTickets = async (user: UserEvent): Promise<void> => {
  const home = await screen.findByRole('button', { name: office.roomNames.en['it-office']! })

  if (home.getAttribute('aria-current') === null) {
    await user.click(home)
    await isInRoom('it-office')
  }

  if (!screen.queryByRole('dialog', { name: 'PC-04' })) {
    await user.click(screen.getByRole('button', { name: 'Use PC-04' }))
  }
}

/** Starts the ticket, or goes on with it, without leaving the computer. */
export const startTicket = async (user: UserEvent, ticket: Ticket): Promise<void> => {
  await openTickets(user)
  await user.click(ticketInList(ticket))

  await user.click(
    screen.getByRole('button', { name: new RegExp(`^(${t.startTicket}|${t.resumeTicket})$`) }),
  )
}

/** Settles when the game of the ticket has loaded. The picture on the monitor in the room shows it too. */
export const isStarted = async (): Promise<void> => {
  await within(screen.getByRole('dialog', { name: 'PC-04' })).findByText(t.ticketActive)
}

/** Starts the ticket and walks to the one who needs help. */
export const playTicket = async (user: UserEvent, ticket: Ticket): Promise<void> => {
  await startTicket(user, ticket)
  await isStarted()
  await user.click(screen.getByRole('button', { name: office.roomNames.en[ticket.roomId]! }))
  await isInRoom(ticket.roomId)
}
