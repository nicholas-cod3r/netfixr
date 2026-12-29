import type { Locale } from '@netfixr/content'
import type { CommandError, LinkLight } from '@netfixr/engine'

/** What the game tells the player after an action. */
export type Notice = CommandError | 'connectionLost' | 'solved' | 'notSolved'

export interface Messages {
  readonly language: string
  readonly loading: string
  readonly loadFailed: string
  readonly retry: string
  readonly rooms: string
  readonly ticket: string
  readonly closeTicket: string
  readonly hint: string
  readonly openHint: string
  readonly closeHint: string
  readonly selectedCable: (cable: string) => string
  readonly pullOut: string
  readonly cancel: string
  readonly openTerminal: (device: string) => string
  readonly leaveComputer: string
  readonly commandLine: string
  readonly cableEnd: (cable: string, end: number, place: string | null) => string
  readonly port: (device: string, port: string, led: LinkLight | null) => string
  readonly notices: Readonly<Record<Notice, string>>
}

export const messages: Readonly<Record<Locale, Messages>> = {
  en: {
    language: 'Language',
    loading: 'Loading…',
    loadFailed: 'The game could not be started. The game server may not be running.',
    retry: 'Try again',
    rooms: 'Rooms',
    ticket: 'Ticket',
    closeTicket: 'Close ticket',
    hint: 'Drag a plug to a port, or click the plug first and then the port. To use a computer, click its screen.',
    openHint: 'Show tip',
    closeHint: 'Close tip',
    selectedCable: (cable) => `Selected: ${cable}`,
    pullOut: 'Pull out',
    cancel: 'Cancel',
    openTerminal: (device) => `Use ${device}`,
    leaveComputer: 'Back to the room',
    commandLine: 'Command',
    cableEnd: (cable, end, place) => `Cable ${cable}, end ${end}: ${place ?? 'loose'}`,
    port: (device, port, led) =>
      `Port ${port} of ${device}${led === null ? '' : led === 'off' ? ', link light off' : ', link light on'}`,
    notices: {
      unknownRoom: 'There is no such room.',
      notHere: 'You cannot reach that from here.',
      endAlreadyPlugged: 'This end of the cable is already plugged in.',
      endNotPlugged: 'This end of the cable is not plugged in.',
      portOccupied: 'There is already a cable in that port.',
      noTerminal: 'This device has no command line.',
      emptyInput: 'Type a command first.',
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
    ticket: 'Hibajegy',
    closeTicket: 'Hibajegy lezárása',
    hint: 'Húzd a csatlakozót egy portra, vagy kattints előbb a csatlakozóra, aztán a portra. A számítógépet a képernyőjére kattintva használhatod.',
    openHint: 'Tipp megjelenítése',
    closeHint: 'Tipp bezárása',
    selectedCable: (cable) => `Kijelölve: ${cable}`,
    pullOut: 'Kihúzás',
    cancel: 'Mégse',
    openTerminal: (device) => `${device} használata`,
    leaveComputer: 'Vissza a szobába',
    commandLine: 'Parancs',
    cableEnd: (cable, end, place) => `${cable} kábel, ${end}. vég: ${place ?? 'nincs bedugva'}`,
    port: (device, port, led) =>
      `${device}, ${port} port${led === null ? '' : led === 'off' ? ', a kapcsolatjelző nem világít' : ', a kapcsolatjelző világít'}`,
    notices: {
      unknownRoom: 'Nincs ilyen szoba.',
      notHere: 'Ezt innen nem éred el.',
      endAlreadyPlugged: 'A kábelnek ez a vége már be van dugva.',
      endNotPlugged: 'A kábelnek ez a vége nincs bedugva.',
      portOccupied: 'Ebben a portban már van kábel.',
      noTerminal: 'Ennek az eszköznek nincs parancssora.',
      emptyInput: 'Előbb írj be egy parancsot.',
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
