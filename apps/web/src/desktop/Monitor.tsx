import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Messages, Notice } from '../i18n/messages.ts'
import type { Point } from '../office/layout.ts'

interface Props {
  readonly label: string
  /** The point on the page from which the window grows as it opens. */
  readonly origin: Point
  /** The computer gives no picture. */
  readonly standby: boolean
  readonly notice: Notice | null
  readonly t: Messages
  readonly onLeave: () => void
  readonly children: ReactNode
}

/** The screen of the computer the player is sitting at. The children are the windows on its desktop. */
export const Monitor = ({ label, origin, standby, notice, t, onLeave, children }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null)
  /** Selecting text and letting go outside must not count as a click outside. */
  const pressedOutside = useRef(false)

  // A layout effect, so that the dialog is already open when the content wants to take the focus.
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.style.transformOrigin = `${origin.x - element.offsetLeft}px ${origin.y - element.offsetTop}px`
    return () => element.close()
  }, [origin])

  return (
    <dialog
      ref={dialog}
      className="monitor"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onLeave()
      }}
      onMouseDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) {
          onLeave()
        }
      }}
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
      <div className="monitor-stand" aria-hidden="true" />
      {notice && (
        <p role="status" className="monitor-notice">
          {t.notices[notice]}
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
    </dialog>
  )
}
