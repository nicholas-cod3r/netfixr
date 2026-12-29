import type { Scenario } from '@netfixr/engine'
import noInternetEn from '../tickets/no-internet-secretariat/en.json' with { type: 'json' }
import noInternetHu from '../tickets/no-internet-secretariat/hu.json' with { type: 'json' }
import noInternetScenario from '../tickets/no-internet-secretariat/scenario.json' with { type: 'json' }
import { scenarioSchema, ticketTextSchema, type TicketText } from './schema.ts'

export type { TicketText } from './schema.ts'

export const locales = ['en', 'hu'] as const
export type Locale = (typeof locales)[number]

export interface Ticket {
  readonly scenario: Scenario
  readonly text: Readonly<Record<Locale, TicketText>>
}

const load = (scenario: unknown, en: unknown, hu: unknown): Ticket => ({
  scenario: scenarioSchema.parse(scenario),
  text: { en: ticketTextSchema.parse(en), hu: ticketTextSchema.parse(hu) },
})

export const tickets: readonly Ticket[] = [load(noInternetScenario, noInternetEn, noInternetHu)]

export const findTicket = (scenarioId: string): Ticket | undefined =>
  tickets.find((ticket) => ticket.scenario.id === scenarioId)
