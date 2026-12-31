import type { OperatingSystem } from '@netfixr/engine'
import type { ReactNode } from 'react'
import type { PowerPhase } from './use-power.ts'

export const powerTexts: Readonly<Record<Exclude<PowerPhase, 'dark' | 'menu'>, string>> = {
  shutDown: 'Shutting down',
  restart: 'Restarting',
  starting: 'Starting…',
}

interface Props {
  readonly system: OperatingSystem | 'printer'
  /** The sign of the system, shown while it starts. */
  readonly icon?: ReactNode
  /** The menu has a screen of its own. */
  readonly phase: Exclude<PowerPhase, 'menu'>
}

/** The screen of a computer or a printer that is being turned on or off. */
export const PowerScreen = ({ system, icon, phase }: Props) => (
  <div className={`power-screen ${system} ${phase}`}>
    {phase === 'starting' && icon}
    {phase !== 'dark' && (
      <>
        <span className="spinner" aria-hidden="true" />
        <p>{powerTexts[phase]}</p>
      </>
    )}
  </div>
)
