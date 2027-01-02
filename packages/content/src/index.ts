import type { Scenario } from '@netfixr/engine'
import officeData from '../offices/small-office/office.json' with { type: 'json' }
import officeEn from '../offices/small-office/en.json' with { type: 'json' }
import officeHu from '../offices/small-office/hu.json' with { type: 'json' }
import brokenCableEn from '../tickets/broken-wall-cable/en.json' with { type: 'json' }
import brokenCableHu from '../tickets/broken-wall-cable/hu.json' with { type: 'json' }
import brokenCableTicket from '../tickets/broken-wall-cable/ticket.json' with { type: 'json' }
import noAddressEn from '../tickets/no-free-address/en.json' with { type: 'json' }
import noAddressHu from '../tickets/no-free-address/hu.json' with { type: 'json' }
import noAddressTicket from '../tickets/no-free-address/ticket.json' with { type: 'json' }
import newComputerEn from '../tickets/new-workstation/en.json' with { type: 'json' }
import newComputerHu from '../tickets/new-workstation/hu.json' with { type: 'json' }
import newComputerTicket from '../tickets/new-workstation/ticket.json' with { type: 'json' }
import noInternetEn from '../tickets/no-internet-secretariat/en.json' with { type: 'json' }
import noInternetHu from '../tickets/no-internet-secretariat/hu.json' with { type: 'json' }
import noInternetTicket from '../tickets/no-internet-secretariat/ticket.json' with { type: 'json' }
import noNamesEn from '../tickets/no-name-resolution/en.json' with { type: 'json' }
import noNamesHu from '../tickets/no-name-resolution/hu.json' with { type: 'json' }
import noNamesTicket from '../tickets/no-name-resolution/ticket.json' with { type: 'json' }
import noPowerEn from '../tickets/computer-does-not-start/en.json' with { type: 'json' }
import noPowerHu from '../tickets/computer-does-not-start/hu.json' with { type: 'json' }
import noPowerTicket from '../tickets/computer-does-not-start/ticket.json' with { type: 'json' }
import noPrinterEn from '../tickets/printer-not-found/en.json' with { type: 'json' }
import noPrinterHu from '../tickets/printer-not-found/hu.json' with { type: 'json' }
import noPrinterTicket from '../tickets/printer-not-found/ticket.json' with { type: 'json' }
import wrongIpEn from '../tickets/wrong-ip-address/en.json' with { type: 'json' }
import wrongIpHu from '../tickets/wrong-ip-address/hu.json' with { type: 'json' }
import wrongIpTicket from '../tickets/wrong-ip-address/ticket.json' with { type: 'json' }
import { buildIdle, buildTicket, officeSchema, type TicketData } from './schema.ts'
import { buildText, readRoomNames, type TicketText } from './text.ts'

export type { TicketText } from './text.ts'

export const locales = ['en', 'hu'] as const
export type Locale = (typeof locales)[number]

export interface Ticket extends TicketData {
  readonly text: Readonly<Record<Locale, TicketText>>
}

/** What a file says in each language. */
type Texts = Readonly<Record<Locale, unknown>>

const inEveryLanguage = <Text>(read: (locale: Locale) => Text): Readonly<Record<Locale, Text>> =>
  Object.fromEntries(locales.map((locale) => [locale, read(locale)])) as Record<Locale, Text>

const officeTexts: Texts = { en: officeEn, hu: officeHu }

/** What the tickets have in common. */
export const office = {
  home: officeSchema.parse(officeData).home,
  roomNames: inEveryLanguage((locale) => readRoomNames(officeTexts[locale])),
}

/** For looking around before the first ticket is started. */
export const idleScenario = buildIdle(officeData)

const load = (ticket: unknown, texts: Texts): Ticket => {
  const data = buildTicket(officeData, ticket)

  return {
    ...data,
    text: inEveryLanguage((locale) =>
      buildText(data.scenario, locale, officeTexts[locale], texts[locale]),
    ),
  }
}

/** In the order in which they are offered to the player. */
export const tickets: readonly Ticket[] = [
  load(noPowerTicket, { en: noPowerEn, hu: noPowerHu }),
  load(noInternetTicket, { en: noInternetEn, hu: noInternetHu }),
  load(brokenCableTicket, { en: brokenCableEn, hu: brokenCableHu }),
  load(wrongIpTicket, { en: wrongIpEn, hu: wrongIpHu }),
  load(noNamesTicket, { en: noNamesEn, hu: noNamesHu }),
  load(noAddressTicket, { en: noAddressEn, hu: noAddressHu }),
  load(noPrinterTicket, { en: noPrinterEn, hu: noPrinterHu }),
  load(newComputerTicket, { en: newComputerEn, hu: newComputerHu }),
]

export const findTicket = (scenarioId: string): Ticket | undefined =>
  tickets.find((ticket) => ticket.scenario.id === scenarioId)

/** That of a ticket, or the one without any. */
export const findScenario = (scenarioId: string): Scenario | undefined =>
  scenarioId === idleScenario.id ? idleScenario : findTicket(scenarioId)?.scenario
