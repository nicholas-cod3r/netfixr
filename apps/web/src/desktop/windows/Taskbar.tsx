import type { NetworkInfo } from '@netfixr/engine'
import { Clock } from '../Clock.tsx'
import {
  findFront,
  minimize,
  programs,
  show,
  type DesktopChange,
  type DesktopState,
  type Program,
} from '../desktop-state.ts'
import { NetworkIcon, networkStatuses, ProgramIcon, SoundIcon } from '../programs.tsx'
import { StartIcon } from './StartIcon.tsx'

export type Popup = 'start' | 'network'

interface Props {
  readonly state: DesktopState
  /** Of the programs that the computer has. */
  readonly titles: Readonly<Partial<Record<Program, string>>>
  readonly status: NetworkInfo['status']
  readonly popup: Popup | null
  readonly onPopup: (popup: Popup | null) => void
  readonly onChange: (change: DesktopChange) => void
}

export const Taskbar = ({ state, titles, status, popup, onPopup, onChange }: Props) => {
  const front = findFront(state)
  const toggle = (which: Popup) => onPopup(popup === which ? null : which)
  const isOpen = (program: Program) => state.windows.some((window) => window.program === program)
  const networkTitle = `Network: ${networkStatuses[status]}`

  return (
    <div className="taskbar" role="toolbar" aria-label="Taskbar">
      <div className="taskbar-programs">
        <button
          type="button"
          data-popup
          aria-label="Start"
          title="Start"
          aria-expanded={popup === 'start'}
          onClick={() => toggle('start')}
        >
          <StartIcon />
        </button>
        {programs
          // The tickets are always at hand.
          .filter((program) => isOpen(program) || (program === 'tickets' && titles[program]))
          .map((program) => (
            <button
              key={program}
              type="button"
              className={isOpen(program) ? 'running' : ''}
              aria-label={titles[program]}
              title={titles[program]}
              aria-current={program === front}
              onClick={() => onChange(program === front ? minimize(program) : show(program))}
            >
              <ProgramIcon program={program} />
            </button>
          ))}
      </div>
      <button
        type="button"
        className="tray"
        data-popup
        aria-label={networkTitle}
        title={networkTitle}
        aria-expanded={popup === 'network'}
        onClick={() => toggle('network')}
        onContextMenu={(event) => {
          event.preventDefault()
          onPopup('network')
        }}
      >
        <NetworkIcon status={status} />
        <SoundIcon />
      </button>
      <Clock />
    </div>
  )
}
