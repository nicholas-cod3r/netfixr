import type { TicketText } from '@netfixr/content'
import type { Messages } from '../i18n/messages.ts'
import { Drawer } from '../ui/Drawer.tsx'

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

export const TicketDrawer = ({
  text,
  open,
  closed,
  t,
  onToggle,
  onCloseTicket,
  onLeave,
}: Props) => (
  <Drawer id="ticket" label={t.ticket} side="right" open={open} onToggle={onToggle}>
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
  </Drawer>
)
