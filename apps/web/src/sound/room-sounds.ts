import type { Command, VisibleState } from '@netfixr/engine'
import { playPlug } from './plug-sounds.ts'
import { playBin } from './printer-sound.ts'
import { playButton, playRelay, playRocker } from './switch-sounds.ts'

/** The relay of a UPS answers its own button only when that has been heard. */
export const BUTTON_TIME = 250
/** Longer than in reality, so that the relay is heard apart from the plug coming out. */
export const TO_BATTERY_TIME = 500
/** A UPS trusts the mains only after a while: when it is back, and also when the UPS is turned on. */
export const TO_MAINS_TIME = 3000

export interface RoomSounds {
  /** To be called with every command that was accepted, and with what was seen before and after. */
  readonly play: (command: Command, before: VisibleState, after: VisibleState) => void
  /** Silences everything that is still to come. */
  readonly stop: () => void
}

export const createRoomSounds = (): RoomSounds => {
  /** UPSs which are about to change over to the battery or to the mains, by device. */
  const toBattery = new Map<string, number>()
  const toMains = new Map<string, number>()

  const cancel = (timers: Map<string, number>, id: string): void => {
    window.clearTimeout(timers.get(id))
    timers.delete(id)
  }

  const stop = (): void => {
    for (const timers of [toBattery, toMains]) {
      for (const id of timers.keys()) {
        cancel(timers, id)
      }
    }
  }

  const playRelays = (before: VisibleState, after: VisibleState): void => {
    for (const { id, kind, powerLight } of after.devices) {
      const earlier = before.devices.find((device) => device.id === id)?.powerLight

      if (kind !== 'ups' || earlier === powerLight) {
        continue
      }

      // While it still waits for the mains to settle, its relay has not left the battery.
      const waited = toMains.has(id)
      cancel(toMains, id)

      const later = (timers: Map<string, number>, source: 'battery' | 'on', delay: number): void =>
        void timers.set(
          id,
          window.setTimeout(() => {
            timers.delete(id)
            playRelay(source)
          }, delay),
        )

      if (earlier === 'off' || powerLight === 'off') {
        cancel(toBattery, id)
        later(toBattery, 'battery', BUTTON_TIME)

        // It starts from the battery, as a test of that, and goes over to the mains only then.
        if (powerLight === 'on') {
          later(toMains, 'on', TO_MAINS_TIME)
        }
      } else if (earlier === 'on' && powerLight === 'battery' && !waited) {
        later(toBattery, 'battery', TO_BATTERY_TIME)
      } else if (earlier === 'battery' && powerLight === 'on') {
        later(toMains, 'on', TO_MAINS_TIME)
      }
    }
  }

  return {
    play: (command, before, after) => {
      switch (command.type) {
        case 'move':
          // What happens in the other room is not heard here.
          stop()
          return
        case 'plugCable':

        case 'unplugCable': {
          // The command was accepted, so the cable is in the room.
          const { kind } = after.cables.find((cable) => cable.id === command.cableId)!
          void playPlug(kind, command.type === 'plugCable' ? 'in' : 'out')
          break
        }

        case 'pressPower': {
          const rocker = after.devices.find((device) => device.id === command.deviceId)?.rocker

          if (rocker) {
            playRocker(rocker)
          } else {
            playButton()
          }

          break
        }

        case 'runTerminal':
        case 'interrupt':
        case 'saveFile':
        case 'closeEditor':
        case 'configureNetwork':
        case 'configurePrinter':
        case 'removePrinter':
        case 'printTestPage':
        case 'browse':
        case 'configureRouter':
        case 'advanceOnt':
        case 'advancePing':
        case 'advancePrinting':
        case 'finishWarmUp':
        case 'shutDown':
        case 'restart':
        case 'startSystem':
        case 'callTechnician':
        case 'askHint':
          return
        case 'discardPages':
          playBin()
          return
        case 'placeTool':

        case 'packTool': {
          const pulledOut = before.cables.find(({ id, ends }) => {
            const later = after.cables.find((cable) => cable.id === id)
            return ends.some((end, index) => end && !later?.ends[index])
          })

          if (pulledOut) {
            void playPlug(pulledOut.kind, 'out')
          }

          return
        }
      }

      playRelays(before, after)
    },
    stop,
  }
}
