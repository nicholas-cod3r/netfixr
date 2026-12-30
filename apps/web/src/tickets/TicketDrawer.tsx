import type { TicketText } from '@netfixr/content'
import type { Messages } from '../i18n/messages.ts'

interface Props {
  readonly text: TicketText
  readonly open: boolean
  /** The ticket has been solved and closed. */
  readonly closed: boolean
  readonly t: Messages
  readonly onToggle: () => void
  readonly onCloseTicket: () => void
  readonly onLeave: () => void
}

/** Slides in from the side. When it is closed, only its tab can be seen and reached. */
export const TicketDrawer = ({
  text,
  open,
  closed,
  t,
  onToggle,
  onCloseTicket,
  onLeave,
}: Props) => (
  <aside className={open ? 'drawer open' : 'drawer'} aria-label={t.ticket}>
    <div className="drawer-content" id="ticket" inert={!open}>
      <h1>{text.title}</h1>
      <p>{text.description}</p>
      <p>{text.briefing}</p>
      {closed ? (
        <>
          <p className="closed">{t.ticketClosed}</p>
          <button type="button" className="primary" onClick={onLeave}>
            {t.backToTickets}
          </button>
        </>
      ) : (
        <button type="button" className="primary" onClick={onCloseTicket}>
          {t.closeTicket}
        </button>
      )}
    </div>
    <button
      type="button"
      className="drawer-tab"
      aria-expanded={open}
      aria-controls="ticket"
      onClick={onToggle}
    >
      {t.ticket}
    </button>
  </aside>
)
