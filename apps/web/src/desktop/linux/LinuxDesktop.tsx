import { useState } from 'react'
import { Terminal } from '../../terminal/Terminal.tsx'
import { Clock } from '../Clock.tsx'
import type { DesktopProps } from '../desktop-props.ts'
import { findFront, leaveTerminal, minimize, show } from '../desktop-state.ts'
import { DesktopWindow } from '../DesktopWindow.tsx'
import { NetworkIcon, networkStatuses, PowerIcon, ProgramIcon, SoundIcon } from '../programs.tsx'
import { Nano } from './Nano.tsx'

const title = 'Terminal'

/**
 * The desktop of a simulated Linux computer, with a bar at the top and the programs on the left, as
 * on many of them. Everything is set on the command line.
 */
export const LinuxDesktop = ({
  shown,
  state,
  live,
  t,
  onChange,
  onRun,
  onSaveFile,
  onCloseEditor,
  onShutDown,
  onRestart,
}: DesktopProps) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const { status } = shown.network
  const { editor } = shown.terminal
  const [window] = state.windows
  const isFront = findFront(state) === 'terminal'
  const active = live && isFront && !menuOpen
  const menuTitle = `System menu, network: ${networkStatuses[status]}`

  return (
    <div
      className="desktop linux"
      onPointerDownCapture={(event) => {
        if (!(event.target as Element).closest('.popup, [data-popup]')) {
          setMenuOpen(false)
        }
      }}
      onKeyDown={(event) => {
        if (menuOpen && event.key === 'Escape') {
          // Otherwise the player would leave the computer.
          event.preventDefault()
          setMenuOpen(false)
        }
      }}
    >
      <div className="top-bar">
        <Clock />
        <button
          type="button"
          className="tray"
          data-popup
          aria-label={menuTitle}
          title={menuTitle}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <NetworkIcon status={status} />
          <SoundIcon />
          <PowerIcon />
        </button>
      </div>
      <div className="dock" role="toolbar" aria-label="Dock">
        <button
          type="button"
          className={window && 'running'}
          aria-label={title}
          title={title}
          onClick={() => onChange(isFront ? minimize('terminal') : show('terminal'))}
        >
          <ProgramIcon program="terminal" />
        </button>
      </div>
      <div className="windows">
        {window && (
          <DesktopWindow
            window={window}
            title={title}
            layer={1}
            active={isFront}
            onChange={onChange}
          >
            {editor ? (
              <Nano
                file={editor}
                state={state.nano}
                active={active}
                onChange={(nano) => onChange((current) => ({ ...current, nano }))}
                onSave={onSaveFile}
                onClose={() => {
                  onChange((current) => ({ ...current, nano: null }))
                  onCloseEditor()
                }}
              />
            ) : (
              <Terminal
                shown={shown.terminal}
                input={state.input}
                active={active}
                t={t}
                onInput={(input) => onChange((current) => ({ ...current, input }))}
                onRun={onRun}
                onExit={() => {
                  onChange(leaveTerminal)
                  onRun('exit')
                }}
              />
            )}
          </DesktopWindow>
        )}
      </div>
      {menuOpen && (
        <div className="popup system-menu" role="dialog" aria-label="System menu">
          <p>
            <NetworkIcon status={status} />
            <span>
              <strong>Wired</strong>
              {networkStatuses[status]}
            </span>
          </p>
          <button type="button" onClick={onRestart}>
            Restart
          </button>
          <button type="button" onClick={onShutDown}>
            Power Off
          </button>
        </div>
      )}
    </div>
  )
}
