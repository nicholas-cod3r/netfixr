import type {
  Command,
  GameSession,
  PortRef,
  VisibleState,
  WaitingOnt,
  WaitingPage,
  WaitingPing,
  WaitingPrinter,
} from '@netfixr/engine'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { DARK_TIME, WARM_UP_TIME } from '../desktop/use-power.ts'
import type { Notice } from '../i18n/messages.ts'

/** How long an ONT is busy with each. A real one needs a minute or so for both together. */
export const ONT_TIMES: Readonly<Record<WaitingOnt['phase'], number>> = {
  starting: 5000,
  registering: 6000,
}

/** The same as on real computers. */
export const PING_TIMES: Readonly<Record<WaitingPing['phase'], number>> = {
  nextPacket: 1000,
  noNeighbour: 3000,
  noAnswer: 4000,
}

/** How long a page is in the queue of a computer before the printer has it. */
export const PRINT_TIMES: Readonly<Record<WaitingPage['phase'], number>> = { sendingPage: 3000 }

/** As long as the screen of the printer shows that it is starting. */
export const WARM_UP_TIMES: Readonly<Record<WaitingPrinter['phase'], number>> = {
  warmingUp: DARK_TIME + WARM_UP_TIME,
}

const waitingTimes = { ...ONT_TIMES, ...PING_TIMES, ...PRINT_TIMES, ...WARM_UP_TIMES }

type Waiting = VisibleState['waiting'][number]

const toCommand = (item: Waiting): Command => {
  if ('sent' in item) {
    return { type: 'advancePing', ...item }
  }

  if ('starts' in item) {
    return { type: 'finishWarmUp', ...item }
  }

  return 'printed' in item ? { type: 'advancePrinting', ...item } : { type: 'advanceOnt', ...item }
}

export interface Game {
  readonly view: VisibleState
  /** About the last thing that the player has done. */
  readonly notice: Notice | null
  /** Where a plug has just been refused. */
  readonly refusedPort: PortRef | null
  /**
   * Runs the commands in order and stops at the first one that is refused. Resolves to whether all of
   * them were accepted.
   */
  readonly run: (...commands: Command[]) => Promise<boolean>
  /** Resolves to whether the ticket is solved. Tells the player only if it is not. */
  readonly check: () => Promise<boolean>
  readonly announce: (notice: Notice) => void
  readonly dismissNotice: () => void
}

export const useGame = (
  session: GameSession,
  initialView: VisibleState,
  onAccepted: (command: Command, before: VisibleState, after: VisibleState) => void,
  onRefused: (command: Command) => void,
  /** Something has changed by itself, as time passes. */
  onAdvanced: (before: VisibleState, after: VisibleState) => void,
): Game => {
  const [view, setView] = useState(initialView)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [refusedPort, setRefusedPort] = useState<PortRef | null>(null)
  /** The same as `view`, but up to date also while commands follow each other. */
  const latest = useRef(initialView)
  const queue = useRef<Promise<void>>(Promise.resolve())

  const dismissNotice = (): void => {
    setNotice(null)
    setRefusedPort(null)
  }

  // One request at a time: otherwise a slow, older answer could overwrite a newer view.
  const enqueue = (task: () => Promise<Notice | null>): Promise<void> => {
    // At once, so that the same message can be seen to come again.
    dismissNotice()

    queue.current = queue.current
      .then(task)
      .catch((): Notice => 'connectionLost')
      .then(setNotice)

    return queue.current
  }

  /** Not something that the player has done, so it neither brings nor removes a message. */
  const advance = useEffectEvent((item: Waiting): void => {
    queue.current = queue.current
      .then(async () => {
        const before = latest.current
        const { view } = await session.dispatch(toCommand(item))
        latest.current = view
        setView(view)
        onAdvanced(before, view)
      })
      .catch(() => undefined)
  })

  /** By what they wait for, so that the time of one does not start again when something else changes. */
  const timers = useRef(new Map<string, ReturnType<typeof setInterval>>())
  const { waiting } = view

  useEffect(() => {
    const running = timers.current
    const wanted = new Map(waiting.map((item) => [JSON.stringify(item), item]))

    for (const [key, timer] of running) {
      if (!wanted.has(key)) {
        clearInterval(timer)
        running.delete(key)
      }
    }

    for (const [key, item] of wanted) {
      if (!running.has(key)) {
        // Again and again, in case the connection to the server is lost just then.
        running.set(
          key,
          setInterval(() => advance(item), waitingTimes[item.phase]),
        )
      }
    }
  }, [waiting])

  useEffect(() => {
    const running = timers.current

    return () => {
      running.forEach((timer) => clearInterval(timer))
      running.clear()
    }
  }, [])

  return {
    view,
    notice,
    refusedPort,
    run: async (...commands) => {
      let accepted = false

      await enqueue(async () => {
        for (const command of commands) {
          const before = latest.current
          const result = await session.dispatch(command)
          latest.current = result.view
          setView(result.view)

          if (result.error) {
            onRefused(command)

            if (command.type === 'plugCable') {
              setRefusedPort(command.port)
            }

            return result.error === 'nothingHappens' ? null : result.error
          }

          onAccepted(command, before, result.view)
        }

        accepted = true
        // Everything else can be seen in the room.
        return commands.at(-1)?.type === 'callTechnician' ? 'repaired' : null
      })

      return accepted
    },
    check: async () => {
      let isSolved = false

      await enqueue(async () => {
        isSolved = (await session.check()).solved
        return isSolved ? null : 'notSolved'
      })

      return isSolved
    },
    announce: setNotice,
    dismissNotice,
  }
}
