import type { Program } from '../desktop-state.ts'

/** What the programs are called on Windows. The ticket system does not belong to it. */
export const titles: Readonly<Record<Exclude<Program, 'tickets'>, string>> = {
  settings: 'Settings',
  browser: 'Web Browser',
  terminal: 'Command Prompt',
}
