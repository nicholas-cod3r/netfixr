import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { NoticeText } from '../game/NoticeText.tsx'
import type { Messages, Notice } from '../i18n/messages.ts'
import type { Point } from '../office/layout.ts'

interface Props {
  /** A computer has a monitor on a stand or is a laptop, and a printer has a small screen of its own. */
  readonly kind: 'monitor' | 'laptop' | 'panel'
  readonly label: string
  /** The point on the page from which the window grows as it opens. Null if it was already open. */
  readonly origin: Point | null
  /** The computer gives no picture. */
  readonly standby: boolean
  /** The lower half of a laptop. */
  readonly deck?: ReactNode
  readonly notice: Notice | null
  readonly t: Messages
  readonly onLeave: () => void
  readonly children: ReactNode
}

/**
 * The screen of the computer the player is sitting at, or that of a printer. It covers the room, but not the bar above it,
 * from where the player can go to another room and come back.
 */
export const Monitor = ({
  kind,
  label,
  origin,
  standby,
  deck,
  notice,
  t,
  onLeave,
  children,
}: Props) => {
  const layer = useRef<HTMLDivElement>(null)
  const monitor = useRef<HTMLDivElement>(null)
  /** Selecting text and letting go outside must not count as a click outside. */
  const pressedOutside = useRef(false)

  // A layout effect, so that the content can take the focus from it.
  useLayoutEffect(() => monitor.current!.focus(), [])

  useLayoutEffect(() => {
    if (origin) {
      const { style, offsetLeft, offsetTop } = monitor.current!
      const { left, top } = layer.current!.getBoundingClientRect()
      style.transformOrigin = `${origin.x - left - offsetLeft}px ${origin.y - top - offsetTop}px`
    }
  }, [origin])

  useEffect(() => {
    const leave = (event: KeyboardEvent): void => {
      // The simulated system uses the key too, and then prevents this.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onLeave()
      }
    }

    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [onLeave])

  return (
    <div
      ref={layer}
      className={origin ? 'monitor-layer opening' : 'monitor-layer'}
      onMouseDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) {
          onLeave()
        }
      }}
    >
      <div
        ref={monitor}
        className={`monitor ${kind}`}
        role="dialog"
        aria-label={label}
        tabIndex={-1}
      >
        <div className="monitor-frame">
          <div className={standby ? 'monitor-screen standby' : 'monitor-screen'}>{children}</div>
          <div className="monitor-chin">
            <span>{label}</span>
            <span
              className={standby ? 'monitor-power standby' : 'monitor-power'}
              aria-hidden="true"
            />
          </div>
        </div>
        {kind === 'monitor' && <div className="monitor-stand" aria-hidden="true" />}
        {kind === 'laptop' && deck}
        {notice && (
          <p role="status" className="monitor-notice">
            <NoticeText notice={notice} t={t} />
          </p>
        )}
        <button
          type="button"
          className="monitor-close"
          aria-label={t.leaveComputer}
          title={t.leaveComputer}
          onClick={onLeave}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M 3 3 L 13 13 M 13 3 L 3 13" />
          </svg>
        </button>
      </div>
    </div>
  )
}
