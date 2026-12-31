import type { Command, GameSession, VisibleState, WaitingOnt } from '@netfixr/engine'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Notice } from '../i18n/messages.ts'

/** How long an ONT is busy with each. A real one needs a minute or so for both together. */
export const ONT_TIMES: Readonly<Record<WaitingOnt['phase'], number>> = {
  starting: 5000,
  registering: 6000,
}

export interface Game {
  readonly view: VisibleState
  readonly notice: Notice | null
  /**
   * Runs the commands in order and stops at the first one that is refused. Resolves to whether all of
   * them were accepted.
   */
  readonly run: (...commands: Command[]) => Promise<boolean>
  readonly closeTicket: () => Promise<void>
  readonly dismissNotice: () => void
}

export const useGame = (
  session: GameSession,
  initialView: VisibleState,
  onAccepted: (command: Command, before: VisibleState, after: VisibleState) => void,
  onSolved: () => void,
): Game => {
  const [view, setView] = useState(initialView)
  const [notice, setNotice] = useState<Notice | null>(null)
  /** The same as `view`, but up to date also while commands follow each other. */
  const latest = useRef(initialView)
  const queue = useRef<Promise<void>>(Promise.resolve())

  // One request at a time: otherwise a slow, older answer could overwrite a newer view.
  const enqueue = (task: () => Promise<Notice | null>): Promise<void> => {
    queue.current = queue.current
      .then(task)
      .catch((): Notice => 'connectionLost')
      .then(setNotice)

    return queue.current
  }

  /** Not something that the player has done, so it neither brings nor removes a message. */
  const advance = useEffectEvent((ont: WaitingOnt): void => {
    queue.current = queue.current
      .then(async () => {
        const { view } = await session.dispatch({ type: 'advanceOnt', ...ont })
        latest.current = view
        setView(view)
      })
      .catch(() => undefined)
  })

  // As a text, so that the time does not start again with every new view.
  const waiting = JSON.stringify(view.waiting)

  useEffect(() => {
    // Again and again, in case the connection to the server is lost just then.
    const timers = (JSON.parse(waiting) as WaitingOnt[]).map((ont) =>
      setInterval(() => advance(ont), ONT_TIMES[ont.phase]),
    )

    return () => timers.forEach((timer) => clearInterval(timer))
  }, [waiting])

  return {
    view,
    notice,
    run: async (...commands) => {
      let accepted = false

      await enqueue(async () => {
        for (const command of commands) {
          const before = latest.current
          const result = await session.dispatch(command)
          latest.current = result.view
          setView(result.view)

          if (result.error) {
            return result.error
          }

          onAccepted(command, before, result.view)
        }

        accepted = true
        // Everything else can be seen in the room.
        return commands.at(-1)?.type === 'callTechnician' ? 'repaired' : null
      })

      return accepted
    },
    closeTicket: () =>
      enqueue(async () => {
        const { solved } = await session.check()

        if (!solved) {
          return 'notSolved'
        }

        onSolved()
        return 'solved'
      }),
    dismissNotice: () => setNotice(null),
  }
}
