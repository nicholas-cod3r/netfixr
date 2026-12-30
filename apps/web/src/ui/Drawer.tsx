import type { ReactNode } from 'react'

interface Props {
  readonly id: string
  readonly label: string
  readonly side: 'left' | 'right'
  readonly open: boolean
  /** Something is about to be dropped into it. */
  readonly receiving?: boolean
  readonly onToggle: () => void
  readonly children: ReactNode
}

/** Slides in from the side. When it is closed, only its tab can be seen and reached. */
export const Drawer = ({ id, label, side, open, receiving = false, onToggle, children }: Props) => (
  <aside
    className={['drawer', side, open && 'open', receiving && 'receiving'].filter(Boolean).join(' ')}
    aria-label={label}
    data-drawer={id}
  >
    <div className="drawer-content" id={id} inert={!open}>
      {children}
    </div>
    <button
      type="button"
      className="drawer-tab"
      aria-expanded={open}
      aria-controls={id}
      onClick={onToggle}
    >
      {label}
    </button>
  </aside>
)
