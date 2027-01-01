import { useEffect, useEffectEvent } from 'react'
import { z } from 'zod'

const placeSchema = z.object({
  roomId: z.string(),
  /** The one in use, in that room. */
  computerId: z.string().optional(),
})

const entrySchema = placeSchema.extend({
  /** One step back is the same room, before the player sat down at the computer. */
  satDown: z.boolean(),
})

/** Where the player is. Every game has the same rooms, so this does not depend on the ticket. */
export type Place = z.infer<typeof placeSchema>

/** What the browser remembers about a place. */
type Entry = z.infer<typeof entrySchema>

/** Null is what the browser has when the page is first opened. */
export const currentEntry = (): Entry | null => entrySchema.safeParse(history.state).data ?? null

const push = (entry: Entry): void => history.pushState(entry, '')

/** Changes what is remembered without taking a step. */
export const correctPlace = (place: Place): void =>
  history.replaceState({ ...place, satDown: false } satisfies Entry, '')

export const enterRoom = (place: Place): void => push({ ...place, satDown: false })

export const sitDown = (place: Place): void => push({ ...place, satDown: true })

/** Goes back if it can, so that the next step back does not lead to the computer again. */
export const standUp = (roomId: string): void => {
  if (currentEntry()?.satDown) {
    history.back()
  } else {
    correctPlace({ roomId })
  }
}

/** Calls `onStep` when the player has used the back or the forward button. */
export const useSteps = (onStep: (place: Place) => void): void => {
  const step = useEffectEvent(() => {
    const entry = currentEntry()

    if (entry) {
      onStep(entry)
    }
  })

  useEffect(() => {
    const listener = (): void => step()
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [])
}
