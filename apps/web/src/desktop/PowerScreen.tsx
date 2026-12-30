import { StartIcon } from './programs.tsx'
import type { PowerPhase } from './use-power.ts'

const texts: Readonly<Record<Exclude<PowerPhase, 'dark'>, string>> = {
  shutDown: 'Shutting down',
  restart: 'Restarting',
  starting: 'Starting…',
}

/** The screen of a computer that is being turned on or off. */
export const PowerScreen = ({ phase }: { readonly phase: PowerPhase }) => (
  <div className={`power-screen ${phase}`}>
    {phase === 'starting' && <StartIcon />}
    {phase !== 'dark' && (
      <>
        <span className="spinner" aria-hidden="true" />
        <p>{texts[phase]}</p>
      </>
    )}
  </div>
)
