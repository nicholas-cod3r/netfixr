import type { ReactNode } from 'react'

interface Props {
  readonly label: string
  /** For a button that shows and hides something. */
  readonly expanded?: boolean
  readonly onClick: () => void
  /** The parts of an icon of 24 × 24 units. */
  readonly children: ReactNode
}

/** Floats above the room. Its label appears next to it. */
export const RoundButton = ({ label, expanded, onClick, children }: Props) => (
  <button
    type="button"
    className="round"
    aria-label={label}
    aria-expanded={expanded}
    onClick={onClick}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
    <span className="round-label" aria-hidden="true">
      {label}
    </span>
  </button>
)
