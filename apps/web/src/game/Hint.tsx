import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { Popout } from '../ui/Popout.tsx'

const bulb = (
  <path
    className="bulb"
    d="M 9 18 h 6 M 10 21 h 4 M 12 3 a 6 6 0 0 0 -3.6 10.8 c 0.7 0.6 0.9 1.3 0.9 2.2 h 5.4 c 0 -0.9 0.2 -1.6 0.9 -2.2 A 6 6 0 0 0 12 3 Z"
  />
)

/** An old key, with its head on the right. */
const key = (
  <svg viewBox="0 -1 32 18" aria-hidden="true">
    <g className="key-head">
      <circle cx={28.4} cy={8} r={2.6} />
      <circle cx={24} cy={4} r={2.6} />
      <circle cx={24} cy={12} r={2.6} />
    </g>
    <path d="M 26 7 H 2 v 2 H 26 Z M 9.6 8.5 H 3.4 v 6.3 h 2.1 v -2.2 h 1.9 v 2.2 h 2.2 Z" />
    <rect x={17.5} y={4.9} width={1.9} height={6.2} rx={0.9} />
  </svg>
)

/** Only looks like the rest of the tip. Longer than any of them, as what is too much is cut off. */
const BLURRED =
  'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(
    5,
  )

interface ToldProps {
  readonly t: Messages
  /** The next paragraph about the same, not told yet. Left out when there is nothing more to tell. */
  readonly next: string | undefined
  /** Asks for that. */
  readonly onMore: () => Promise<unknown>
  /** What the player has been told. In paragraphs. */
  readonly children: ReactNode
}

const Told = ({ t, next, onMore, children }: ToldProps) => {
  const told = useRef<HTMLDivElement>(null)
  /** Only what arrives now fades in, not what is read again later. */
  const [asked, setAsked] = useState(false)

  const askForMore = async (): Promise<void> => {
    setAsked(true)
    await onMore()
    // Otherwise the focus would be lost together with the button.
    told.current?.focus()
  }

  return (
    <>
      <div ref={told} className={asked ? 'told asked' : 'told'} tabIndex={-1}>
        {children}
      </div>
      {next !== undefined && (
        <button
          type="button"
          className="more-hint"
          aria-label={t.moreHint}
          title={t.moreHint}
          onClick={() => void askForMore()}
        >
          <span className="blurred" aria-hidden="true">
            {/* Invisible: it keeps the place, so that the card does not jump when the text arrives. */}
            <span className="place">{next}</span>
            <span className="filler">{BLURRED}</span>
          </span>
          <span className="key">{key}</span>
        </button>
      )}
    </>
  )
}

interface Props extends ToldProps {
  readonly title: string
  readonly open: boolean
  readonly onToggle: (click?: MouseEvent) => void
}

/** During a ticket it is shown only when the player asks for it, so that there is room for thinking first. */
export const Hint = ({ title, open, onToggle, ...told }: Props) => (
  <Popout
    label={open ? told.t.closeHint : told.t.openHint}
    title={title}
    closeLabel={told.t.close}
    className="hint"
    role="note"
    open={open}
    onToggle={onToggle}
    icon={bulb}
  >
    <Told {...told} />
  </Popout>
)
