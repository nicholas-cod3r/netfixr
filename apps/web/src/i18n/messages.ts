import type { Locale } from '@netfixr/content'
import type {
  CommandError,
  Connector,
  LineFault,
  PowerLight,
  VisibleCable,
  VisiblePort,
} from '@netfixr/engine'
import type { TicketStatus } from '../tickets/TicketList.tsx'

/** What the game tells the player after an action. */
export type Notice = CommandError | 'connectionLost' | 'repaired' | 'solved' | 'notSolved'

export interface Messages {
  readonly language: string
  readonly loading: string
  readonly loadFailed: string
  readonly retry: string
  readonly rooms: string
  readonly tickets: string
  readonly level: (level: number) => string
  readonly statuses: Readonly<Record<TicketStatus, string>>
  readonly startOver: string
  readonly ticket: string
  readonly ticketClosed: string
  readonly backToTickets: string
  readonly closeTicket: string
  /** How the game is operated. */
  readonly controls: string
  readonly openHint: string
  readonly closeHint: string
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
  readonly noSignal: string
  readonly leaveComputer: string
  readonly commandLine: string
  readonly cableEnd: (cable: string, end: string, place: string | null) => string
  readonly port: (device: string, port: Pick<VisiblePort, 'label' | 'connector' | 'led'>) => string
  readonly tools: string
  readonly cableTester: string
  readonly spareCable: string
  readonly takeOut: string
  readonly bringHere: (from: string) => string
  readonly putAway: string
  /** `lamps` tells for the wires 1 to 8 whether their lamp lights up. */
  readonly lamps: (tester: string, lamps: readonly boolean[]) => string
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

const cableColours = {
  en: ['blue', 'yellow', 'pink', 'green', 'purple'],
  hu: ['kék', 'sárga', 'rózsaszín', 'zöld', 'lila'],
} as const

export const messages: Readonly<Record<Locale, Messages>> = {
  en: {
    language: 'Language',
    loading: 'Loading…',
    loadFailed: 'The game could not be started. The game server may not be running.',
    retry: 'Try again',
    rooms: 'Rooms',
    tickets: 'Tickets',
    level: (level) => `Level ${level}`,
    statuses: { new: 'New', started: 'In progress', solved: 'Solved' },
    startOver: 'Start over',
    ticket: 'Ticket',
    ticketClosed: 'This ticket is closed.',
    backToTickets: 'Back to the tickets',
    closeTicket: 'Close ticket',
    controls:
      'Drag a plug to a port, or click the plug first and then the port. To use a computer, click its screen.',
    openHint: 'Tip',
    closeHint: 'Close tip',
    showRear: 'Rear of the rack',
    showFront: 'Front of the rack',
    cable: (kind, number) =>
      ({
        patch: `${cableColours.en[number % cableColours.en.length]} cable`,
        power: `power cable ${number + 1}`,
        cord: `power strip cable ${number + 1}`,
      })[kind],
    end: (fits, end) =>
      ({ rj45: `end ${end}`, schuko: 'wall plug', c13: 'UPS plug', inlet: 'device plug' })[fits],
    selectedCable: (cable) => `Selected: ${cable}`,
    pullOut: 'Pull out',
    cancel: 'Cancel',
    openTerminal: (device) => `Use ${device}`,
    powerButton: (device, light) =>
      `Power button of ${device}, ${light === 'battery' ? 'running on battery' : `light ${light}`}`,
    rockerSwitch: (device, light) => `Switch of ${device}, light ${light}`,
    noSignal: 'No signal',
    leaveComputer: 'Back to the room',
    commandLine: 'Command',
    cableEnd: (cable, end, place) => `${capitalize(cable)}, ${end}: ${place ?? 'loose'}`,
    port: (device, { label, connector, led }) => {
      switch (connector) {
        case 'inlet':
          return `Power inlet of ${device}`
        case 'captive':
          return `Built-in cable of ${device}`
        case 'schuko':
        case 'c13':
          return `Outlet ${label} of ${device}`
        case 'rj45':
          return `Port ${label} of ${device}${led === null ? '' : led === 'off' ? ', link light off' : ', link light on'}`
      }
    },
    tools: 'Tools',
    cableTester: 'Cable tester',
    spareCable: 'Spare UTP cable',
    takeOut: 'take out',
    bringHere: (from) => `bring here from: ${from}`,
    putAway: 'put away',
    lamps: (tester, lamps) => `Lamps of ${tester}, lit: ${litWires(lamps) || 'none'}`,
    callTechnician: 'Call the technician',
    whichLine: 'Which line is faulty?',
    whichFault: 'What is wrong with it?',
    faults: {
      brokenWire: 'Broken wire',
      shortCircuit: 'Short circuit',
      swappedWires: 'Swapped wires',
    },
    requestRepair: 'Request the repair',
    notices: {
      unknownRoom: 'There is no such room.',
      notHere: 'You cannot reach that from here.',
      endAlreadyPlugged: 'This end of the cable is already plugged in.',
      endNotPlugged: 'This end of the cable is not plugged in.',
      captiveEnd: 'This cable is part of the device.',
      wrongConnector: 'This plug does not fit there.',
      portOccupied: 'There is already a cable in that port.',
      noPowerButton: 'This device has no power button.',
      nothingHappens: 'You press the button, but nothing happens.',
      poweredOff: 'The computer is not running.',
      noTerminal: 'This device has no command line.',
      emptyInput: 'Type a command first.',
      cableAttached: 'There is still a cable in it. Pull that out first.',
      stillPlugged: 'This cable is still plugged in. Pull it out first.',
      wrongDiagnosis: 'The technician did not find that fault on this line, and repaired nothing.',
      repaired: 'The technician has replaced the damaged cable in the wall.',
      connectionLost: 'No connection to the server. Your game is not lost, try again.',
      solved: 'Fixed! The user can work again, the ticket is closed.',
      notSolved: 'The user reports that the problem is still there.',
    },
  },
  hu: {
    language: 'Nyelv',
    loading: 'Betöltés…',
    loadFailed: 'A játékot nem sikerült elindítani. Lehet, hogy nem fut a játékszerver.',
    retry: 'Újra',
    rooms: 'Szobák',
    tickets: 'Hibajegyek',
    level: (level) => `${level}. szint`,
    statuses: { new: 'Új', started: 'Folyamatban', solved: 'Megoldva' },
    startOver: 'Újrakezdés',
    ticket: 'Hibajegy',
    ticketClosed: 'Ez a hibajegy le van zárva.',
    backToTickets: 'Vissza a hibajegyekhez',
    closeTicket: 'Hibajegy lezárása',
    controls:
      'Húzd a csatlakozót egy portra, vagy kattints előbb a csatlakozóra, aztán a portra. A számítógépet a képernyőjére kattintva használhatod.',
    openHint: 'Tipp',
    closeHint: 'Tipp bezárása',
    showRear: 'A rack hátulról',
    showFront: 'A rack elölről',
    cable: (kind, number) =>
      ({
        patch: `${cableColours.hu[number % cableColours.hu.length]} kábel`,
        power: `${number + 1}. tápkábel`,
        cord: `${number + 1}. elosztókábel`,
      })[kind],
    end: (fits, end) =>
      ({
        rj45: `${end}. vég`,
        schuko: 'villásdugó',
        c13: 'szünetmentes felőli dugó',
        inlet: 'készülék felőli dugó',
      })[fits],
    selectedCable: (cable) => `Kijelölve: ${cable}`,
    pullOut: 'Kihúzás',
    cancel: 'Mégse',
    openTerminal: (device) => `${device} használata`,
    powerButton: (device, light) =>
      `${device} bekapcsológombja, ${light === 'battery' ? 'akkumulátorról megy' : light === 'on' ? 'világít' : 'nem világít'}`,
    rockerSwitch: (device, light) =>
      `${device} kapcsolója, ${light === 'on' ? 'világít' : 'nem világít'}`,
    noSignal: 'Nincs jel',
    leaveComputer: 'Vissza a szobába',
    commandLine: 'Parancs',
    cableEnd: (cable, end, place) => `${capitalize(cable)}, ${end}: ${place ?? 'nincs bedugva'}`,
    port: (device, { label, connector, led }) => {
      switch (connector) {
        case 'inlet':
          return `${device}, tápcsatlakozó`
        case 'captive':
          return `${device}, beépített kábel`
        case 'schuko':
        case 'c13':
          return `${device}, ${label}. konnektor`
        case 'rj45':
          return `${device}, ${label} port${led === null ? '' : led === 'off' ? ', a kapcsolatjelző nem világít' : ', a kapcsolatjelző világít'}`
      }
    },
    tools: 'Eszközök',
    cableTester: 'Kábelteszter',
    spareCable: 'Tartalék UTP kábel',
    takeOut: 'elővesz',
    bringHere: (from) => `idehoz innen: ${from}`,
    putAway: 'eltesz',
    lamps: (tester, lamps) => `${tester} lámpái, világít: ${litWires(lamps) || 'egyik sem'}`,
    callTechnician: 'Szerelő hívása',
    whichLine: 'Melyik vonal hibás?',
    whichFault: 'Mi a baja?',
    faults: {
      brokenWire: 'Szakadt ér',
      shortCircuit: 'Zárlat',
      swappedWires: 'Felcserélt erek',
    },
    requestRepair: 'Javítás kérése',
    notices: {
      unknownRoom: 'Nincs ilyen szoba.',
      notHere: 'Ezt innen nem éred el.',
      endAlreadyPlugged: 'A kábelnek ez a vége már be van dugva.',
      endNotPlugged: 'A kábelnek ez a vége nincs bedugva.',
      captiveEnd: 'Ez a kábel a készülék része.',
      wrongConnector: 'Ez a dugó ide nem illik.',
      portOccupied: 'Ebben a csatlakozóban már van kábel.',
      noPowerButton: 'Ezen az eszközön nincs bekapcsológomb.',
      nothingHappens: 'Megnyomod a gombot, de nem történik semmi.',
      poweredOff: 'A számítógép nem fut.',
      noTerminal: 'Ennek az eszköznek nincs parancssora.',
      emptyInput: 'Előbb írj be egy parancsot.',
      cableAttached: 'Még van benne kábel. Előbb húzd ki.',
      stillPlugged: 'Ez a kábel még be van dugva. Előbb húzd ki.',
      wrongDiagnosis: 'A szerelő ezen a vonalon nem találta ezt a hibát, így nem javított semmit.',
      repaired: 'A szerelő kicserélte a falban a sérült kábelt.',
      connectionLost: 'Nincs kapcsolat a szerverrel. A játékod nem veszett el, próbáld újra.',
      solved: 'Megjavult! A felhasználó újra tud dolgozni, a hibajegy lezárva.',
      notSolved: 'A felhasználó szerint a hiba továbbra is fennáll.',
    },
  },
}

export const pickLocale = (preferred: readonly string[]): Locale => {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]

    if (language === 'en' || language === 'hu') {
      return language
    }
  }

  return 'en'
}
