import type { VisibleCable } from '@netfixr/engine'
import { isNetworkCable } from '../cabling/cabling.ts'
import powerIn1 from './power-in-1.mp3'
import powerIn2 from './power-in-2.mp3'
import powerIn3 from './power-in-3.mp3'
import powerOut1 from './power-out-1.mp3'
import powerOut2 from './power-out-2.mp3'
import powerOut3 from './power-out-3.mp3'
import networkIn1 from './rj45-in-1.mp3'
import networkIn2 from './rj45-in-2.mp3'
import networkIn3 from './rj45-in-3.mp3'
import networkOut from './rj45-out.mp3'
import { load, playNext } from './recordings.ts'

export type PlugAction = 'in' | 'out'

const network = { in: load(networkIn1, networkIn2, networkIn3), out: load(networkOut) }

const power = {
  in: load(powerIn1, powerIn2, powerIn3),
  out: load(powerOut1, powerOut2, powerOut3),
}

/** How long a plug is on its way when it is moved from one port to another in a single step. */
const MOVE_TIME = 250
let pulledOutAt = -Infinity

/**
 * A plug going in or coming out. The recordings take turns, as no two real plugs sound the same.
 */
export const playPlug = async (kind: VisibleCable['kind'], action: PlugAction): Promise<void> => {
  const recordings = (isNetworkCable({ kind }) ? network : power)[action]

  if (action === 'out') {
    pulledOutAt = performance.now()
  } else {
    const wait = pulledOutAt + MOVE_TIME - performance.now()

    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }

  await playNext(recordings)
}
