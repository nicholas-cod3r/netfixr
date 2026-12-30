import { useRef, type PointerEvent, type ReactNode } from 'react'
import type { Point } from '../office/layout.ts'
import {
  close,
  minimize,
  moveTo,
  show,
  toggleMaximized,
  type DesktopChange,
  type OpenWindow,
} from './desktop-state.ts'
import { ProgramIcon, titles } from './programs.tsx'

interface Props {
  readonly window: OpenWindow
  /** Those with a higher number are in front. */
  readonly layer: number
  readonly active: boolean
  readonly onChange: (change: DesktopChange) => void
  readonly children: ReactNode
}

interface Drag {
  readonly pointer: Point
  readonly offset: Point
  /** The pointer drags the window only as far as this, so that its title can always be reached. */
  readonly area: DOMRect
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

export const DesktopWindow = ({ window, layer, active, onChange, children }: Props) => {
  const drag = useRef<Drag | null>(null)
  const { program, offset, minimized, maximized } = window
  const title = titles[program]

  const grab = (event: PointerEvent): void => {
    if (event.button !== 0 || maximized) {
      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)

    drag.current = {
      pointer: { x: event.clientX, y: event.clientY },
      offset,
      area: event.currentTarget.closest('.windows')!.getBoundingClientRect(),
    }
  }

  const move = (event: PointerEvent): void => {
    if (!drag.current) {
      return
    }

    const { pointer, offset: start, area } = drag.current

    onChange(
      moveTo(program, {
        x: start.x + clamp(event.clientX, area.left, area.right) - pointer.x,
        y: start.y + clamp(event.clientY, area.top, area.bottom) - pointer.y,
      }),
    )
  }

  const drop = (): void => {
    drag.current = null
  }

  return (
    <section
      className={['window', program, active && 'active', maximized && 'maximized']
        .filter(Boolean)
        .join(' ')}
      style={{
        zIndex: layer,
        transform: maximized ? undefined : `translate(${offset.x}px, ${offset.y}px)`,
      }}
      aria-label={title}
      hidden={minimized}
      onPointerDown={() => onChange(show(program))}
      onFocus={() => onChange(show(program))}
    >
      {/* Grabbing the title does not take the focus away from the content. */}
      <header className="window-title" onMouseDown={(event) => event.preventDefault()}>
        <ProgramIcon program={program} />
        <h2
          onPointerDown={grab}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          onDoubleClick={() => onChange(toggleMaximized(program))}
        >
          {title}
        </h2>
        <button
          type="button"
          aria-label={`Minimize ${title}`}
          onClick={() => onChange(minimize(program))}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M 1 6 H 11" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={`${maximized ? 'Restore' : 'Maximize'} ${title}`}
          onClick={() => onChange(toggleMaximized(program))}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path
              d={
                maximized
                  ? 'M 1 3.5 H 8.5 V 11 H 1 Z M 3.5 3.5 V 1 H 11 V 8.5 H 8.5'
                  : 'M 1.5 1.5 H 10.5 V 10.5 H 1.5 Z'
              }
            />
          </svg>
        </button>
        <button
          type="button"
          className="window-close"
          aria-label={`Close ${title}`}
          onClick={() => onChange(close(program))}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M 1 1 L 11 11 M 11 1 L 1 11" />
          </svg>
        </button>
      </header>
      {children}
    </section>
  )
}
