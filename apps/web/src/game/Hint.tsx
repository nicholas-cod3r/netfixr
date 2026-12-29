import type { Messages } from '../i18n/messages.ts'

interface Props {
  readonly open: boolean
  readonly t: Messages
  readonly onToggle: () => void
}

/** A tip at the bottom of the room. Once dismissed, it can be called back with the question mark. */
export const Hint = ({ open, t, onToggle }: Props) =>
  open ? (
    <div className="card hint" role="note">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M 9 18 h 6 M 10 21 h 4 M 12 3 a 6 6 0 0 0 -3.6 10.8 c 0.7 0.6 0.9 1.3 0.9 2.2 h 5.4 c 0 -0.9 0.2 -1.6 0.9 -2.2 A 6 6 0 0 0 12 3 Z" />
      </svg>
      <p>{t.hint}</p>
      <button
        type="button"
        className="plain"
        aria-label={t.closeHint}
        title={t.closeHint}
        onClick={onToggle}
      >
        ×
      </button>
    </div>
  ) : (
    <button
      type="button"
      className="help"
      aria-label={t.openHint}
      title={t.openHint}
      onClick={onToggle}
    >
      ?
    </button>
  )
