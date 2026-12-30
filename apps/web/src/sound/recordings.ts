/** Loads the recordings with the page, so that the first one sounds without a delay. */
export const load = (...urls: readonly string[]): HTMLAudioElement[] =>
  urls.map((url) => {
    const audio = new Audio(url)
    audio.preload = 'auto'
    return audio
  })

/** Plays the first of the recordings, and leaves the next one for the next time. */
export const playNext = async (recordings: HTMLAudioElement[]): Promise<void> => {
  const recording = recordings.shift()!
  recordings.push(recording)

  try {
    recording.currentTime = 0
    await recording.play()
  } catch {
    // Sound is decoration: a computer without audio must be able to play all the same.
  }
}
