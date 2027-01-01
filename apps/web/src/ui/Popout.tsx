import { Fragment, useRef, useState, type ReactNode } from 'react'
import { RoundButton } from './RoundButton.tsx'

interface Props {
  /** Of the button. */
  readonly label: string
  readonly closeLabel: string
  /** The parts of the icon on the button. */
  readonly icon: ReactNode
  readonly className: string
  readonly role?: 'note'
  readonly open: boolean
  readonly onToggle: () => void
  readonly children: ReactNode
}

/**
 * A round button and the card that comes out of it. The card is always there, so that it can be seen going
 * back into the button, but its content begins anew whenever it is opened.
 */
export const Popout = ({
  label,
  closeLabel,
  icon,
  className,
  role,
  open,
  onToggle,
  children,
}: Props) => {
  const button = useRef<HTMLButtonElement>(null)
  const [wasOpen, setWasOpen] = useState(open)
  const [openings, setOpenings] = useState(0)

  if (open !== wasOpen) {
    setWasOpen(open)
    setOpenings(open ? openings + 1 : openings)
  }

  return (
    <>
      <div className={`card beside ${className}`} role={role} hidden={!open}>
        <div className="beside-content">
          <Fragment key={openings}>{children}</Fragment>
        </div>
        <button
          type="button"
          className="card-close"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={() => {
            onToggle()
            // Otherwise the focus would be lost together with this button.
            button.current!.focus()
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M 3 3 L 13 13 M 13 3 L 3 13" />
          </svg>
        </button>
      </div>
      <RoundButton ref={button} label={label} expanded={open} onClick={onToggle}>
        {icon}
      </RoundButton>
    </>
  )
}
