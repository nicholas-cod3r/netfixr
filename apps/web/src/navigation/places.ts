import { useEffect, useEffectEvent } from 'react'
import { z } from 'zod'

const placeSchema = z.object({
  /** Not known until the game has loaded. */
  roomId: z.string().optional(),
  /** The one in use, in that room. */
  computerId: z.string().optional(),
})

const entrySchema = placeSchema.extend({
  ticketId: z.string(),
  /** How many steps back the list is from which the game was opened. */
  steps: z.number().int().positive(),
  /** One step back is the same room, before the player sat down at the computer. */
  satDown: z.boolean(),
})

/** Where the player is in a game. */
export type Place = z.infer<typeof placeSchema>

/** What the browser remembers about a place. It outlives the page, so the game may be gone. */
export type Entry = z.infer<typeof entrySchema>

/** Null is the list of tickets, and also what the browser has when the page is first opened. */
export const currentEntry = (): Entry | null => entrySchema.safeParse(history.state).data ?? null

const push = (entry: Entry | null): void => history.pushState(entry, '')

export const enterList = (): void => push(null)

export const enterGame = (ticketId: string): void => push({ ticketId, steps: 1, satDown: false })

/** For a game that cannot be continued, so that the player does not come across it again. */
export const returnToList = ({ steps }: Entry): void => history.go(-steps)

/** The places below are in the game that the player is in. */
export const enterRoom = (place: Place): void => {
  const { ticketId, steps } = currentEntry()!
  push({ ...place, ticketId, steps: steps + 1, satDown: false })
}

export const sitDown = (place: Place): void => {
  const { ticketId, steps } = currentEntry()!
  push({ ...place, ticketId, steps: steps + 1, satDown: true })
}

/** Goes back if it can, so that the next step back does not lead to the computer again. */
export const standUp = (): void => {
  const entry = currentEntry()!

  if (entry.satDown) {
    history.back()
    return
  }

  correctPlace({ computerId: undefined })
}

/** Changes what is remembered without taking a step. */
export const correctPlace = (change: Place): void =>
  history.replaceState({ ...currentEntry()!, ...change }, '')

/** Calls `onStep` when the player has used the back or the forward button. */
export const useSteps = (onStep: (entry: Entry | null) => void): void => {
  const step = useEffectEvent(() => onStep(currentEntry()))

  useEffect(() => {
    const listener = (): void => step()
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [])
}
