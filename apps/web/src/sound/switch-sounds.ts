import { load, playNext } from './recordings.ts'
import powerButton from './power-button.mp3'
import relayBattery from './relay-battery.mp3'
import relayMains from './relay-mains.mp3'
import rockerOff from './rocker-off.mp3'
import rockerOn from './rocker-on.mp3'

const button = load(powerButton)
const rocker = { on: load(rockerOn), off: load(rockerOff) }
const relay = { battery: load(relayBattery), on: load(relayMains) }

/** A button which springs back sounds the same whether it turns something on or off. */
export const playButton = (): void => void playNext(button)

export const playRocker = (position: keyof typeof rocker): void => void playNext(rocker[position])

/** The relay inside a UPS, as it changes over to its battery or back to the mains (`on`). */
export const playRelay = (source: keyof typeof relay): void => void playNext(relay[source])
