import type { VisibleDevice, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState } from 'react'

/** How long the phases take, in milliseconds. */
export const CLOSING_TIME = 2500
export const DARK_TIME = 1500
export const STARTING_TIME = 3000
/** A printer has to get warm as well. */
export const WARM_UP_TIME = 8000

/** First the device closes its programs, for one of two reasons. A start begins with a dark screen. */
export type PowerPhase = 'shutDown' | 'restart' | 'dark' | 'starting'

/** Names what is on the screen of a computer or a printer until it is turned off. */
export const screenKey = ({ id, desktop, panel }: VisibleDevice): string =>
  `${id}#${(desktop ?? panel)?.starts}`

interface Power {
  /** Undefined while the device can be used. */
  readonly phaseOf: (device: VisibleDevice) => PowerPhase | undefined
  /** Lets the device close its programs, then calls `complete`, which really turns it off. */
  readonly close: (
    device: VisibleDevice,
    phase: 'shutDown' | 'restart',
    complete: () => Promise<unknown>,
  ) => void
  /** Has to be called before the player leaves the room, because nothing can be done from outside. */
  readonly completeAll: () => void
  /** Has to be told about every change in a room. */
  readonly watch: (before: VisibleState, after: VisibleState) => void
}

/** The simulation knows no time: turning a device on or off takes time only here. */
export const usePower = (): Power => {
  /** These are by screen. */
  const [phases, setPhases] = useState<ReadonlyMap<string, PowerPhase>>(new Map())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const closing = useRef(new Map<string, () => void>())

  useEffect(() => {
    const running = timers.current
    return () => running.forEach((timer) => clearTimeout(timer))
  }, [])

  const enter = (key: string, phase: PowerPhase, time: number, next: () => void): void => {
    setPhases((current) => new Map(current).set(key, phase))
    timers.current.set(key, setTimeout(next, time))
  }

  const stop = (key: string): void => {
    clearTimeout(timers.current.get(key))
    timers.current.delete(key)
    closing.current.delete(key)
  }

  const leave = (key: string): void => {
    stop(key)
    setPhases((current) => new Map([...current].filter(([other]) => other !== key)))
  }

  return {
    phaseOf: (device) => phases.get(screenKey(device)),
    close: (device, phase, complete) => {
      const key = screenKey(device)

      // The phase lasts until the computer is off, so that its programs do not come back meanwhile.
      const finish = (): void => {
        stop(key)
        void complete().then(() => leave(key))
      }

      closing.current.set(key, finish)
      enter(key, phase, CLOSING_TIME, finish)
    },
    completeAll: () => closing.current.forEach((finish) => finish()),
    watch: (before, after) => {
      for (const device of after.devices) {
        // One that was not in sight before has been running for a while.
        const earlier = before.devices.find(({ id }) => id === device.id)
        const key = screenKey(device)

        if (!earlier || screenKey(earlier) === key) {
          continue
        }

        // The power may have gone while the computer was still busy.
        leave(screenKey(earlier))

        if (device.desktop ?? device.panel) {
          const startingTime = device.panel ? WARM_UP_TIME : STARTING_TIME

          enter(key, 'dark', DARK_TIME, () =>
            enter(key, 'starting', startingTime, () => leave(key)),
          )
        }
      }
    },
  }
}
