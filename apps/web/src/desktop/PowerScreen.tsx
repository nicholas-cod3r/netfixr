import type { OperatingSystem } from '@netfixr/engine'
import type { ReactNode } from 'react'
import type { PowerPhase } from './use-power.ts'

const texts: Readonly<Record<Exclude<PowerPhase, 'dark'>, string>> = {
  shutDown: 'Shutting down',
  restart: 'Restarting',
  starting: 'Starting…',
}

interface Props {
  readonly system: OperatingSystem
  /** The sign of the system, shown while it starts. */
  readonly icon: ReactNode
  readonly phase: PowerPhase
}

/** The screen of a computer that is being turned on or off. */
export const PowerScreen = ({ system, icon, phase }: Props) => (
  <div className={`power-screen ${system} ${phase}`}>
    {phase === 'starting' && icon}
    {phase !== 'dark' && (
      <>
        <span className="spinner" aria-hidden="true" />
        <p>{texts[phase]}</p>
      </>
    )}
  </div>
)
