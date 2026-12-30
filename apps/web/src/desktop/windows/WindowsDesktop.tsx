import { useState, type ReactNode } from 'react'
import { Terminal } from '../../terminal/Terminal.tsx'
import type { DesktopProps } from '../desktop-props.ts'
import {
  findFront,
  leaveTerminal,
  programs,
  showSettings,
  type DesktopChange,
  type Program,
} from '../desktop-state.ts'
import { DesktopWindow } from '../DesktopWindow.tsx'
import { NetworkIcon, networkStatuses } from '../programs.tsx'
import { Settings } from './Settings.tsx'
import { StartMenu } from './StartMenu.tsx'
import { Taskbar, type Popup } from './Taskbar.tsx'
import { titles } from './titles.ts'

/**
 * The desktop of a simulated Windows 11 computer. Everything is where it is on a real one, but there
 * is only as much of it as the tickets need.
 */
export const WindowsDesktop = ({
  shown,
  state,
  live,
  t,
  onChange,
  onRun,
  onConfigure,
  onShutDown,
  onRestart,
}: DesktopProps) => {
  const [popup, setPopup] = useState<Popup | null>(null)
  const { status } = shown.network
  const front = findFront(state)

  const contents: Readonly<Record<Program, ReactNode>> = {
    settings: (
      <Settings
        network={shown.network}
        page={state.page}
        edit={state.edit}
        live={live}
        onEdit={(edit) => onChange((current) => ({ ...current, edit }))}
        onPage={(page) => onChange((current) => ({ ...current, page }))}
        onSave={onConfigure}
      />
    ),
    terminal: (
      <Terminal
        shown={shown.terminal}
        input={state.input}
        active={live && front === 'terminal' && !popup}
        t={t}
        onInput={(input) => onChange((current) => ({ ...current, input }))}
        onRun={onRun}
        onExit={() => {
          onChange(leaveTerminal)
          onRun('exit')
        }}
      />
    ),
  }

  const openFromPopup = (change: DesktopChange): void => {
    setPopup(null)
    onChange(change)
  }

  return (
    <div
      className="desktop"
      onPointerDownCapture={(event) => {
        if (!(event.target as Element).closest('.popup, [data-popup]')) {
          setPopup(null)
        }
      }}
      onKeyDown={(event) => {
        if (popup && event.key === 'Escape') {
          // Otherwise the player would leave the computer.
          event.preventDefault()
          setPopup(null)
        }
      }}
    >
      <div className="windows">
        {/* Always in the same order: an element that moves in the document would lose the focus. */}
        {programs.map((program) => {
          const layer = state.windows.findIndex((window) => window.program === program)
          const window = state.windows[layer]
          return (
            window && (
              <DesktopWindow
                key={program}
                window={window}
                title={titles[program]}
                layer={layer + 1}
                active={program === front}
                onChange={onChange}
              >
                {contents[program]}
              </DesktopWindow>
            )
          )
        })}
      </div>
      {popup === 'start' && (
        <StartMenu onOpen={openFromPopup} onShutDown={onShutDown} onRestart={onRestart} />
      )}
      {popup === 'network' && (
        <div className="popup network-popup" role="dialog" aria-label="Network">
          <p>
            <NetworkIcon status={status} />
            <span>
              <strong>Ethernet</strong>
              {networkStatuses[status]}
            </span>
          </p>
          <button type="button" onClick={() => openFromPopup(showSettings('network'))}>
            Network and internet settings
          </button>
        </div>
      )}
      <Taskbar
        state={state}
        status={status}
        popup={popup}
        onPopup={setPopup}
        onChange={(change) => openFromPopup(change)}
      />
    </div>
  )
}
