import mistake from './mistake.wav'
import success from './success.wav'
import { load, playNext } from './recordings.ts'

const sounds = { mistake: load(mistake), success: load(success) }

/** Unlike the other sounds, nothing in the room makes these: the game tells the player how it went. */
export const playSignal = (signal: keyof typeof sounds): void => void playNext(sounds[signal])
