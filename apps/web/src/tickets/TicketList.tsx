import type { Locale, Ticket } from '@netfixr/content'
import type { Messages } from '../i18n/messages.ts'

export type TicketStatus = 'new' | 'started' | 'solved'

interface Props {
  readonly tickets: readonly Ticket[]
  readonly locale: Locale
  readonly t: Messages
  readonly statusOf: (ticket: Ticket) => TicketStatus
  readonly onOpen: (ticket: Ticket) => void
  readonly onRestart: (ticket: Ticket) => void
}

/** The first screen: the tickets waiting for the player, grouped by level. */
export const TicketList = ({ tickets, locale, t, statusOf, onOpen, onRestart }: Props) => {
  const levels = [...new Set(tickets.map((ticket) => ticket.level))]
  return (
    <main className="tickets">
      <h1>{t.tickets}</h1>
      {levels.map((level) => (
        <section key={level} aria-label={t.level(level)}>
          <h2>{t.level(level)}</h2>
          <ul>
            {tickets
              .filter((ticket) => ticket.level === level)
              .map((ticket) => {
                const status = statusOf(ticket)
                return (
                  <li key={ticket.scenario.id}>
                    <button type="button" className="ticket-card" onClick={() => onOpen(ticket)}>
                      <span className="ticket-title">{ticket.text[locale].title}</span>
                      <span className={`status ${status}`}>{t.statuses[status]}</span>
                    </button>
                    {status === 'started' && (
                      <button type="button" onClick={() => onRestart(ticket)}>
                        {t.startOver}
                      </button>
                    )}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </main>
  )
}
