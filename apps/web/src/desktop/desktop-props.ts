import type { NetworkInput, RouterInput, VisibleDesktop } from '@netfixr/engine'
import type { ReactNode } from 'react'
import type { Messages } from '../i18n/messages.ts'
import type { DesktopChange, DesktopState } from './desktop-state.ts'

/** What the desktop of every system needs. */
export interface DesktopProps {
  readonly shown: VisibleDesktop
  readonly state: DesktopState
  /** The player sits in front of it. Otherwise it is only seen from a distance. */
  readonly live: boolean
  readonly t: Messages
  /** The ticket system, which only the player's own computer has. */
  readonly tickets?: { readonly title: string; readonly content: ReactNode } | undefined
  readonly onChange: (change: DesktopChange) => void
  /** The player has entered a line on the command line. */
  readonly onRun: (input: string) => void
  /** The player stops the command that is running there. */
  readonly onInterrupt: () => void
  /** Resolves to whether the settings were accepted. */
  readonly onConfigure: (input: NetworkInput) => Promise<boolean>
  /** Adds a printer or changes its address. Resolves to whether the address was accepted. */
  readonly onConfigurePrinter: (address: string) => Promise<boolean>
  readonly onRemovePrinter: () => void
  readonly onPrintTestPage: () => void
  /** The player opens an address in the browser. */
  readonly onBrowse: (address: string) => void
  /** Saves the settings of the router in the browser. Resolves to whether they were accepted. */
  readonly onConfigureRouter: (input: RouterInput) => Promise<boolean>
  /** The player saves the file that is open on the command line. Resolves to whether it was saved. */
  readonly onSaveFile: (text: string) => Promise<boolean>
  readonly onCloseEditor: () => void
  readonly onShutDown: () => void
  readonly onRestart: () => void
}
