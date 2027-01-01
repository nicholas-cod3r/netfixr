import mistake from './mistake.mp3'
import success from './success.mp3'
import { load, playNext } from './recordings.ts'

const sounds = { mistake: load(mistake), success: load(success) }

/** Unlike the other sounds, nothing in the room makes these: the game tells the player how it went. */
export const playSignal = (signal: keyof typeof sounds): void => void playNext(sounds[signal])
