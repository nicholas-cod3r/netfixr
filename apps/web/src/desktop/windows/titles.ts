import type { Program } from '../desktop-state.ts'

/** What the programs are called on Windows. */
export const titles: Readonly<Record<Program, string>> = {
  settings: 'Settings',
  browser: 'Web Browser',
  terminal: 'Command Prompt',
}
