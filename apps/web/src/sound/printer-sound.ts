import { load, playNext } from './recordings.ts'
import paperBin from './paper-bin.mp3'
import printer from './printer.mp3'

const recordings = load(printer)
const bin = load(paperBin)

/** A printer prints one page. When the next one comes sooner, the sound of that goes on from there. */
export const playPrinter = (): void => void playNext(recordings)

export const stopPrinter = (): void => {
  for (const recording of recordings) {
    if (!recording.paused) {
      recording.pause()
    }
  }
}

/** The printed pages are crumpled up, and fall into the bin. */
export const playBin = (): void => void playNext(bin)
