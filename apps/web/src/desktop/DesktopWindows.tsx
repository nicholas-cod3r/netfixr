import type { ReactNode } from 'react'
import {
  findFront,
  programs,
  type DesktopChange,
  type DesktopState,
  type Program,
} from './desktop-state.ts'
import { DesktopWindow } from './DesktopWindow.tsx'

interface Props {
  readonly state: DesktopState
  /** Of the programs that this system has. */
  readonly titles: Readonly<Partial<Record<Program, string>>>
  readonly contents: Readonly<Partial<Record<Program, ReactNode>>>
  readonly onChange: (change: DesktopChange) => void
}

/** The part of the desktop where the open programs are. */
export const DesktopWindows = ({ state, titles, contents, onChange }: Props) => {
  const front = findFront(state)

  return (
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
              title={titles[program]!}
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
  )
}
