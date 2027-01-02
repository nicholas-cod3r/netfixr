import { useState } from 'react'
import { Browser } from '../../browser/Browser.tsx'
import { Terminal } from '../../terminal/Terminal.tsx'
import { Clock } from '../Clock.tsx'
import type { DesktopProps } from '../desktop-props.ts'
import { findFront, leaveTerminal, minimize, show, type Program } from '../desktop-state.ts'
import { DesktopWindows } from '../DesktopWindows.tsx'
import { NetworkIcon, networkStatuses, PowerIcon, ProgramIcon, SoundIcon } from '../programs.tsx'
import { Nano } from './Nano.tsx'

const titles = { browser: 'Web Browser', terminal: 'Terminal' } as const

/**
 * The desktop of a simulated Linux computer, with a bar at the top and the programs on the left, as
 * on many of them. Its own settings are made on the command line.
 */
export const LinuxDesktop = ({
  shown,
  state,
  live,
  t,
  onChange,
  onRun,
  onInterrupt,
  onBrowse,
  onConfigureRouter,
  onSaveFile,
  onCloseEditor,
  onShutDown,
  onRestart,
}: DesktopProps) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const { status } = shown.network
  const { editor } = shown.terminal
  const front = findFront(state)
  const isActive = (program: Program): boolean => live && front === program && !menuOpen
  const menuTitle = `System menu, network: ${networkStatuses[status]}`

  const contents = {
    browser: (
      <Browser
        shown={shown.browser}
        t={t}
        state={state.browser}
        active={isActive('browser')}
        onChange={(browser) => onChange((current) => ({ ...current, browser }))}
        onBrowse={onBrowse}
        onConfigureRouter={onConfigureRouter}
      />
    ),
    terminal: editor ? (
      <Nano
        file={editor}
        state={state.nano}
        active={isActive('terminal')}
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
        active={isActive('terminal')}
        t={t}
        onInput={(input) => onChange((current) => ({ ...current, input }))}
        onRun={onRun}
        onInterrupt={onInterrupt}
        onExit={() => {
          onChange(leaveTerminal)
          onRun('exit')
        }}
      />
    ),
  }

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
        {(['browser', 'terminal'] as const).map((program) => (
          <button
            key={program}
            type="button"
            className={state.windows.some((window) => window.program === program) ? 'running' : ''}
            aria-label={titles[program]}
            title={titles[program]}
            onClick={() => onChange(front === program ? minimize(program) : show(program))}
          >
            <ProgramIcon program={program} />
          </button>
        ))}
      </div>
      <DesktopWindows state={state} titles={titles} contents={contents} onChange={onChange} />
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
