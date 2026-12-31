import type { Command, VisibleDevice, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState } from 'react'

/** How long the phases take, in milliseconds. */
export const CLOSING_TIME = 2500
export const DARK_TIME = 1500
export const STARTING_TIME = 3000
/** How many seconds the player has to choose a system. */
export const MENU_SECONDS = 10
/** A printer has to get warm as well. */
export const WARM_UP_TIME = 8000

/**
 * First the device closes its programs, for one of two reasons. A start begins with a dark screen. Then a
 * computer with two systems shows a `menu`.
 */
export type PowerPhase = 'shutDown' | 'restart' | 'dark' | 'menu' | 'starting'

interface Progress {
  readonly phase: PowerPhase
  /** Until the menu closes by itself. */
  readonly secondsLeft: number
}

/** Names what is on the screen of a computer or a printer until it is turned off. */
export const screenKey = ({ id, desktop, panel }: VisibleDevice): string =>
  `${id}#${(desktop ?? panel)?.starts}`

interface Power {
  /** Undefined while the device can be used. */
  readonly phaseOf: (device: VisibleDevice) => PowerPhase | undefined
  /** Counts down while the menu is shown. */
  readonly secondsLeft: (device: VisibleDevice) => number
  /** Starts the system that would start by itself anyway, without waiting for it. */
  readonly leaveMenu: (device: VisibleDevice) => void
  /** Lets the device close its programs, then calls `complete`, which really turns it off. */
  readonly close: (
    device: VisibleDevice,
    phase: 'shutDown' | 'restart',
    complete: () => Promise<unknown>,
  ) => void
  /**
   * Has to be called before the player leaves the room or puts something into the bag, because nothing can
   * be done from outside.
   */
  readonly completeAll: () => void
  /** Has to be told about every change in a room, and what has caused it. */
  readonly watch: (command: Command, before: VisibleState, after: VisibleState) => void
}

/** The simulation knows no time: turning a device on or off takes time only here. */
export const usePower = (): Power => {
  /** These are by screen. */
  const [phases, setPhases] = useState<ReadonlyMap<string, Progress>>(new Map())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const closing = useRef(new Map<string, () => void>())

  useEffect(() => {
    const running = timers.current
    return () => running.forEach((timer) => clearTimeout(timer))
  }, [])

  const enter = (
    key: string,
    phase: PowerPhase,
    time: number,
    next: () => void,
    secondsLeft = 0,
  ): void => {
    setPhases((current) => new Map(current).set(key, { phase, secondsLeft }))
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

  const start = (device: VisibleDevice): void => {
    const key = screenKey(device)
    enter(key, 'starting', device.panel ? WARM_UP_TIME : STARTING_TIME, () => leave(key))
  }

  const showMenu = (device: VisibleDevice, secondsLeft: number): void =>
    enter(
      screenKey(device),
      'menu',
      1000,
      () => (secondsLeft > 1 ? showMenu(device, secondsLeft - 1) : start(device)),
      secondsLeft,
    )

  return {
    phaseOf: (device) => phases.get(screenKey(device))?.phase,
    secondsLeft: (device) => phases.get(screenKey(device))?.secondsLeft ?? 0,
    leaveMenu: (device) => {
      stop(screenKey(device))
      start(device)
    },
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
    watch: (command, before, after) => {
      for (const device of after.devices) {
        // One that was not in sight before has been running for a while.
        const earlier = before.devices.find(({ id }) => id === device.id)
        const key = screenKey(device)

        if (!earlier || screenKey(earlier) === key) {
          continue
        }

        // The power may have gone while the computer was still busy.
        leave(screenKey(earlier))

        if (command.type === 'startSystem') {
          // The player has just chosen it in the menu.
          start(device)
        } else if (device.desktop ?? device.panel) {
          enter(key, 'dark', DARK_TIME, () =>
            device.desktop?.otherSystem ? showMenu(device, MENU_SECONDS) : start(device),
          )
        }
      }
    },
  }
}
