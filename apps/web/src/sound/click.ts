import first from './plug-1.wav'
import second from './plug-2.wav'
import third from './plug-3.wav'

// Loaded with the page, so that the first plug clicks without a delay.
const recordings = [first, second, third].map((url) => {
  const audio = new Audio(url)
  audio.preload = 'auto'
  return audio
})

let next = 0

/** An RJ45 plug snapping into its jack. The recordings take turns, as no two real plugs sound the same. */
export const playClick = async (): Promise<void> => {
  const recording = recordings[next]!
  next = (next + 1) % recordings.length

  try {
    recording.currentTime = 0
    await recording.play()
  } catch {
    // Sound is decoration: a computer without audio must be able to play all the same.
  }
}
