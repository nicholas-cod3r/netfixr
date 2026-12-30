import type { Messages } from '../i18n/messages.ts'
import { RoundButton } from '../ui/RoundButton.tsx'

interface Props {
  /** The help for the current ticket. */
  readonly text: string
  readonly open: boolean
  readonly t: Messages
  readonly onToggle: () => void
}

/** Shown only when the player asks for it, so that there is room for thinking first. */
export const Hint = ({ text, open, t, onToggle }: Props) => (
  <>
    {open && (
      <div className="card beside hint" role="note">
        <p>{text}</p>
        <p>{t.controls}</p>
      </div>
    )}
    <RoundButton label={open ? t.closeHint : t.openHint} expanded={open} onClick={onToggle}>
      <path
        className="bulb"
        d="M 9 18 h 6 M 10 21 h 4 M 12 3 a 6 6 0 0 0 -3.6 10.8 c 0.7 0.6 0.9 1.3 0.9 2.2 h 5.4 c 0 -0.9 0.2 -1.6 0.9 -2.2 A 6 6 0 0 0 12 3 Z"
      />
    </RoundButton>
  </>
)
