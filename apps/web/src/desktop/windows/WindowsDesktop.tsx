import { useState, type ReactNode } from 'react'
import { Browser } from '../../browser/Browser.tsx'
import { Terminal } from '../../terminal/Terminal.tsx'
import type { DesktopProps } from '../desktop-props.ts'
import {
  findFront,
  leaveTerminal,
  showSettings,
  type DesktopChange,
  type Program,
} from '../desktop-state.ts'
import { DesktopWindows } from '../DesktopWindows.tsx'
import { NetworkIcon, networkStatuses } from '../programs.tsx'
import { Settings } from './Settings.tsx'
import { StartMenu } from './StartMenu.tsx'
import { Taskbar, type Popup } from './Taskbar.tsx'
import { titles as ownTitles } from './titles.ts'

/**
 * The desktop of a simulated Windows 11 computer. Everything is where it is on a real one, but there
 * is only as much of it as the tickets need.
 */
export const WindowsDesktop = ({
  shown,
  state,
  live,
  t,
  tickets,
  onChange,
  onRun,
  onInterrupt,
  onConfigure,
  onConfigurePrinter,
  onRemovePrinter,
  onPrintTestPage,
  onBrowse,
  onConfigureRouter,
  onShutDown,
  onRestart,
}: DesktopProps) => {
  const [popup, setPopup] = useState<Popup | null>(null)
  const { status } = shown.network
  const front = findFront(state)

  const titles = { ...ownTitles, ...(tickets ? { tickets: tickets.title } : {}) }

  const contents: Readonly<Record<Program, ReactNode>> = {
    tickets: tickets?.content,
    settings: (
      <Settings
        network={shown.network}
        page={state.page}
        edit={state.edit}
        live={live}
        onEdit={(edit) => onChange((current) => ({ ...current, edit }))}
        onPage={(page) => onChange((current) => ({ ...current, page }))}
        onSave={onConfigure}
        printer={shown.printer}
        printerEdit={state.printerEdit}
        onPrinterEdit={(printerEdit) => onChange((current) => ({ ...current, printerEdit }))}
        onSavePrinter={onConfigurePrinter}
        onRemovePrinter={onRemovePrinter}
        onPrintTestPage={onPrintTestPage}
      />
    ),
    browser: (
      <Browser
        shown={shown.browser}
        t={t}
        state={state.browser}
        active={live && front === 'browser' && !popup}
        onChange={(browser) => onChange((current) => ({ ...current, browser }))}
        onBrowse={onBrowse}
        onConfigureRouter={onConfigureRouter}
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
        onInterrupt={onInterrupt}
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
      <DesktopWindows state={state} titles={titles} contents={contents} onChange={onChange} />
      {popup === 'start' && (
        <StartMenu
          ticketsTitle={tickets?.title}
          onOpen={openFromPopup}
          onShutDown={onShutDown}
          onRestart={onRestart}
        />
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
        titles={titles}
        status={status}
        popup={popup}
        onPopup={setPopup}
        onChange={(change) => openFromPopup(change)}
      />
    </div>
  )
}
