import office from '../offices/small-office/office.json' with { type: 'json' }
import officeEn from '../offices/small-office/en.json' with { type: 'json' }
import officeHu from '../offices/small-office/hu.json' with { type: 'json' }
import brokenCableEn from '../tickets/broken-wall-cable/en.json' with { type: 'json' }
import brokenCableHu from '../tickets/broken-wall-cable/hu.json' with { type: 'json' }
import brokenCableTicket from '../tickets/broken-wall-cable/ticket.json' with { type: 'json' }
import noInternetEn from '../tickets/no-internet-secretariat/en.json' with { type: 'json' }
import noInternetHu from '../tickets/no-internet-secretariat/hu.json' with { type: 'json' }
import noInternetTicket from '../tickets/no-internet-secretariat/ticket.json' with { type: 'json' }
import noPowerEn from '../tickets/computer-does-not-start/en.json' with { type: 'json' }
import noPowerHu from '../tickets/computer-does-not-start/hu.json' with { type: 'json' }
import noPowerTicket from '../tickets/computer-does-not-start/ticket.json' with { type: 'json' }
import {
  buildTicket,
  officeTextSchema,
  ticketTextSchema,
  type TicketData,
  type TicketText,
} from './schema.ts'

export type { TicketText } from './schema.ts'

export const locales = ['en', 'hu'] as const
export type Locale = (typeof locales)[number]

export interface Ticket extends TicketData {
  readonly text: Readonly<Record<Locale, TicketText>>
}

const roomNames = { en: officeTextSchema.parse(officeEn), hu: officeTextSchema.parse(officeHu) }

const load = (ticket: unknown, en: unknown, hu: unknown): Ticket => ({
  ...buildTicket(office, ticket),
  text: {
    en: { ...ticketTextSchema.parse(en), ...roomNames.en },
    hu: { ...ticketTextSchema.parse(hu), ...roomNames.hu },
  },
})

/** In the order in which they are offered to the player. */
export const tickets: readonly Ticket[] = [
  load(noInternetTicket, noInternetEn, noInternetHu),
  load(noPowerTicket, noPowerEn, noPowerHu),
  load(brokenCableTicket, brokenCableEn, brokenCableHu),
]

export const findTicket = (scenarioId: string): Ticket | undefined =>
  tickets.find((ticket) => ticket.scenario.id === scenarioId)
