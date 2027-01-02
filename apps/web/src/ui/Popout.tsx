import {
  Fragment,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { RoundButton } from './RoundButton.tsx'

interface Props {
  /** Of the button. */
  readonly label: string
  /** At the top of the card. */
  readonly title: string
  readonly closeLabel: string
  /** The parts of the icon on the button. */
  readonly icon: ReactNode
  readonly className: string
  readonly role?: 'note'
  readonly open: boolean
  /** With the click on the button, unless the card is closed in another way. */
  readonly onToggle: (click?: MouseEvent) => void
  readonly children: ReactNode
}

/**
 * A round button and the card that comes out of it. The card is always there, so that it can be seen going
 * back into the button, but its content begins anew whenever it is opened.
 */
export const Popout = ({
  label,
  title,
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

  const close = (): void => {
    onToggle()
    // Otherwise the focus would be lost together with the card.
    button.current!.focus()
  }

  const closeByKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      // Only the card: behind it there may be something that the key closes too.
      event.stopPropagation()
      close()
    }
  })

  useEffect(() => {
    if (!open) {
      return
    }

    document.addEventListener('keydown', closeByKey, true)
    return () => document.removeEventListener('keydown', closeByKey, true)
  }, [open])

  return (
    <>
      <div className={`card beside ${className}`} role={role} hidden={!open}>
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="card-close"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={close}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M 3 3 L 13 13 M 13 3 L 3 13" />
            </svg>
          </button>
        </header>
        <div className="beside-content">
          <Fragment key={openings}>{children}</Fragment>
        </div>
      </div>
      <RoundButton ref={button} label={label} expanded={open} onClick={onToggle}>
        {icon}
      </RoundButton>
    </>
  )
}
