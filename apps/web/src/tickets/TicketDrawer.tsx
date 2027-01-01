import type { TicketText } from '@netfixr/content'
import type { Messages } from '../i18n/messages.ts'
import { Drawer } from '../ui/Drawer.tsx'

interface Props {
  readonly text: TicketText
  /** The name of the room that the ticket comes from. */
  readonly place: string
  readonly open: boolean
  /** The ticket has been solved and closed. */
  readonly closed: boolean
  readonly t: Messages
  readonly onToggle: () => void
  readonly onCloseTicket: () => void
  /** Leads to the next ticket. Left out where the player is already in the right room for that. */
  readonly onGoHome?: (() => void) | undefined
}

export const TicketDrawer = ({
  text,
  place,
  open,
  closed,
  t,
  onToggle,
  onCloseTicket,
  onGoHome,
}: Props) => (
  <Drawer id="ticket" label={t.ticket} side="right" open={open} onToggle={onToggle}>
    <h1>{text.title}</h1>
    <p className="ticket-place">{t.ticketPlace(place)}</p>
    <p>{text.description}</p>
    {closed ? (
      <>
        <p className="closed">{t.ticketClosed}</p>
        {onGoHome && (
          <button type="button" className="primary" onClick={onGoHome}>
            {t.backToOffice}
          </button>
        )}
      </>
    ) : (
      <button type="button" className="primary" onClick={onCloseTicket}>
        {t.closeTicket}
      </button>
    )}
  </Drawer>
)
