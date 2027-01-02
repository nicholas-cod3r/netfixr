import { locales, type Locale } from '@netfixr/content'
import type {
  CommandError,
  Connector,
  LineFault,
  PowerLight,
  VisibleCable,
  VisiblePort,
} from '@netfixr/engine'
import type { TicketStatus } from '../tickets/TicketProgram.tsx'
import en from './en.json' with { type: 'json' }
import hu from './hu.json' with { type: 'json' }

/** What the game tells the player after an action. That nothing happens can be seen. */
export type Notice =
  Exclude<CommandError, 'nothingHappens'> | 'connectionLost' | 'repaired' | 'solved' | 'notSolved'

export interface Messages {
  /** The name of the language in the language itself. */
  readonly languageName: string
  readonly language: string
  readonly loading: string
  readonly loadFailed: string
  readonly retry: string
  /** What every website of the simulated internet says. */
  readonly websiteLoaded: string
  /** Above what the search engine of the simulated internet has found. */
  readonly searchResults: (query: string) => string
  readonly rooms: string
  readonly tickets: string
  readonly level: (level: number) => string
  readonly statuses: Readonly<Record<TicketStatus, string>>
  readonly startOver: string
  readonly restartQuestion: string
  readonly restartWarning: string
  readonly restartSolvedWarning: string
  readonly ticket: string
  readonly ticketPlace: (room: string) => string
  readonly chooseTicket: string
  readonly startTicket: string
  readonly resumeTicket: string
  /** What to do next. */
  readonly ticketActive: string
  readonly ticketClosed: string
  readonly backToOffice: string
  /** The player claims that the ticket is solved. */
  readonly done: string
  /** The first thing to read: where the tickets are. */
  readonly welcome: string
  /** Above what the player has to know for a ticket. */
  readonly briefing: string
  /** The tip after a ticket: where the next one is. */
  readonly closedHint: string
  readonly openHint: string
  /** Asks for the exact values as well. */
  readonly moreHint: string
  readonly closeHint: string
  readonly close: string
  readonly showRear: string
  readonly showFront: string
  /** `number` counts the cables of the same kind from 0. */
  readonly cable: (kind: VisibleCable['kind'], number: number) => string
  readonly end: (fits: Exclude<Connector, 'captive'>, end: number) => string
  readonly selectedCable: (cable: string) => string
  readonly pullOut: string
  readonly cancel: string
  readonly openTerminal: (device: string) => string
  readonly powerButton: (device: string, light: PowerLight | null) => string
  readonly rockerSwitch: (device: string, light: PowerLight | null) => string
  /** `computer` is the one that has printed the page on top. */
  readonly discardPages: (computer: string) => string
  readonly noSignal: string
  readonly leaveComputer: string
  readonly commandLine: string
  readonly cableEnd: (cable: string, end: string, place: string | null) => string
  readonly port: (device: string, port: Pick<VisiblePort, 'label' | 'connector' | 'led'>) => string
  readonly tools: string
  readonly toolbox: string
  readonly cableTester: string
  /** The player's own computer. */
  readonly adminLaptop: string
  readonly spareCable: string
  readonly takeOut: string
  readonly bringHere: (from: string) => string
  readonly putAway: string
  /** `lamps` tells for the wires 1 to 8 whether their lamp lights up. */
  readonly lamps: (tester: string, lamps: readonly boolean[]) => string
  /** For the lamps that have names instead of numbers. */
  readonly namedLamps: (device: string, lit: readonly string[]) => string
  readonly callTechnician: string
  readonly whichLine: string
  readonly whichFault: string
  readonly faults: Readonly<Record<LineFault, string>>
  readonly requestRepair: string
  readonly notices: Readonly<Record<Notice, string>>
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const litWires = (lamps: readonly boolean[]): string =>
  lamps.flatMap((lit, index) => (lit ? [index + 1] : [])).join(', ')

export const cableColours = [
  'blue',
  'yellow',
  'pink',
  'green',
  'purple',
  'orange',
  'white',
  'brown',
] as const

/** Puts the values into the places marked as `{name}`. */
const fill = (text: string, values: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (_place, name: string) => String(values[name]))

const listLamps = (
  { lit, none }: Readonly<Record<'lit' | 'none', string>>,
  tester: string,
  lamps: string,
): string => fill(lamps === '' ? none : lit, { tester, lamps })

/** English is the reference: every other language needs the same texts. */
const createMessages = (texts: typeof en): Messages => ({
  ...texts,
  searchResults: (query) => fill(texts.searchResults, { query }),
  level: (level) => fill(texts.level, { level }),
  ticketPlace: (room) => fill(texts.ticketPlace, { room }),
  cable: (kind, number) =>
    kind === 'patch'
      ? texts.cable.patch[cableColours[number % cableColours.length]!]
      : fill(texts.cable[kind], { number: number + 1 }),
  end: (fits, end) => fill(texts.end[fits], { number: end }),
  selectedCable: (cable) => fill(texts.selectedCable, { cable }),
  openTerminal: (device) => fill(texts.openTerminal, { device }),
  powerButton: (device, light) => fill(texts.powerButton[light ?? 'off'], { device }),
  rockerSwitch: (device, light) =>
    fill(texts.rockerSwitch[light === 'on' ? 'on' : 'off'], { device }),
  discardPages: (computer) => fill(texts.discardPages, { computer }),
  cableEnd: (cable, end, place) => {
    const values = { cable: capitalize(cable), end }
    return place === null
      ? fill(texts.cableEnd.loose, values)
      : fill(texts.cableEnd.plugged, { ...values, place })
  },
  port: (device, { label, connector, led }) => {
    switch (connector) {
      case 'inlet':
      case 'captive':
        return fill(texts.port[connector], { device })
      case 'schuko':
      case 'c13':
        return fill(texts.port.outlet, { device, label })

      case 'sc':
        return fill(texts.port.network.noLight, { device, label })

      case 'rj45': {
        const light = led === null ? 'noLight' : led === 'off' ? 'lightOff' : 'lightOn'
        return fill(texts.port.network[light], { device, label })
      }
    }
  },
  bringHere: (room) => fill(texts.bringHere, { room }),
  lamps: (tester, lamps) => listLamps(texts.lamps, tester, litWires(lamps)),
  namedLamps: (device, lit) => listLamps(texts.lamps, device, lit.join(', ')),
})

export const messages: Readonly<Record<Locale, Messages>> = {
  en: createMessages(en),
  hu: createMessages(hu),
}

export const pickLocale = (preferred: readonly string[]): Locale => {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]
    const locale = locales.find((item) => item === language)

    if (locale) {
      return locale
    }
  }

  return 'en'
}
