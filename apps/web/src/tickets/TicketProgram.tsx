import type { Locale, Ticket } from '@netfixr/content'
import { useRef, useState } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { Briefing } from './Briefing.tsx'
import { RestartQuestion } from './RestartQuestion.tsx'

/** `active` is the one in whose office the player is, `started` one that waits for the player. */
export type TicketStatus = 'new' | 'started' | 'active' | 'solved'

/** A ticket whose game is being loaded, or could not be. */
export interface Opening {
  readonly ticketId: string
  readonly failed: boolean
}

/** What the computer knows about the program. */
export interface TicketSelection {
  readonly selectedId: string | null
  readonly onSelect: (ticketId: string) => void
  /** The player claims that the active ticket is solved. */
  readonly onDone: () => void
}

interface Props extends TicketSelection {
  readonly tickets: readonly Ticket[]
  readonly locale: Locale
  readonly roomNames: Readonly<Record<string, string>>
  readonly t: Messages
  readonly opening: Opening | null
  readonly statusOf: (ticket: Ticket) => TicketStatus
  /** Starts the ticket, or goes on with it. */
  readonly onStart: (ticket: Ticket) => void
  /** Gives up what has been done so far, or starts a ticket again that has been solved. */
  readonly onRestart: (ticket: Ticket) => void
}

/**
 * The ticket system on the player's own computer: the tickets by level, and the one that is selected.
 * Unlike the rest of the computer it speaks the language of the game, because the users write in it.
 */
export const TicketProgram = ({
  tickets,
  locale,
  roomNames,
  t,
  selectedId,
  opening,
  statusOf,
  onSelect,
  onDone,
  onStart,
  onRestart,
}: Props) => {
  const [isAsking, setIsAsking] = useState(false)
  const restart = useRef<HTMLButtonElement>(null)
  const levels = [...new Set(tickets.map((ticket) => ticket.level))]
  const selected = tickets.find((ticket) => ticket.scenario.id === selectedId)

  const renderActions = (ticket: Ticket) => {
    const status = statusOf(ticket)
    const isOpening = opening?.ticketId === ticket.scenario.id

    if (isOpening && !opening.failed) {
      return <p role="status">{t.loading}</p>
    }

    return (
      <>
        {isOpening && <p role="alert">{t.loadFailed}</p>}
        {status === 'active' && <p className="ticket-active">{t.ticketActive}</p>}
        <div className="ticket-actions">
          {status === 'active' && (
            <button type="button" className="primary" onClick={onDone}>
              {t.done}
            </button>
          )}
          {(status === 'new' || status === 'started') && (
            <button type="button" className="primary" onClick={() => onStart(ticket)}>
              {status === 'started' ? t.resumeTicket : t.startTicket}
            </button>
          )}
          {status !== 'new' && (
            <button
              ref={restart}
              type="button"
              className={status === 'solved' ? 'primary' : undefined}
              onClick={() => setIsAsking(true)}
            >
              {t.startOver}
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <div className="ticket-program">
      <nav aria-label={t.tickets}>
        {levels.map((level) => (
          <section key={level} aria-label={t.level(level)}>
            <h3>{t.level(level)}</h3>
            <ul>
              {tickets
                .filter((ticket) => ticket.level === level)
                .map((ticket) => {
                  const { id } = ticket.scenario
                  const status = statusOf(ticket)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={id === selectedId}
                        onClick={() => onSelect(id)}
                      >
                        <span className="ticket-title">{ticket.text[locale].title}</span>{' '}
                        <span className={`status ${status}`}>{t.statuses[status]}</span>
                      </button>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </nav>
      {selected ? (
        <article key={selected.scenario.id}>
          <h3>{selected.text[locale].title}</h3>
          <p className="ticket-place">{t.ticketPlace(roomNames[selected.roomId]!)}</p>
          <p>{selected.text[locale].description}</p>
          <Briefing text={selected.text[locale].briefing} t={t} />
          {renderActions(selected)}
        </article>
      ) : (
        <p className="ticket-none">{t.chooseTicket}</p>
      )}
      {selected && isAsking && (
        <RestartQuestion
          solved={statusOf(selected) === 'solved'}
          t={t}
          onRestart={() => {
            setIsAsking(false)
            onRestart(selected)
          }}
          onCancel={() => {
            setIsAsking(false)
            restart.current!.focus()
          }}
        />
      )}
    </div>
  )
}
