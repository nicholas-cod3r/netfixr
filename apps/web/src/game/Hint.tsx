import type { Messages } from '../i18n/messages.ts'
import { Popout } from '../ui/Popout.tsx'

interface Props {
  /** The help for the current ticket, or for the beginning. In paragraphs. */
  readonly texts: readonly string[]
  readonly open: boolean
  readonly t: Messages
  readonly onToggle: () => void
}

/** During a ticket it is shown only when the player asks for it, so that there is room for thinking first. */
export const Hint = ({ texts, open, t, onToggle }: Props) => (
  <Popout
    label={open ? t.closeHint : t.openHint}
    closeLabel={t.close}
    className="hint"
    role="note"
    open={open}
    onToggle={onToggle}
    icon={
      <path
        className="bulb"
        d="M 9 18 h 6 M 10 21 h 4 M 12 3 a 6 6 0 0 0 -3.6 10.8 c 0.7 0.6 0.9 1.3 0.9 2.2 h 5.4 c 0 -0.9 0.2 -1.6 0.9 -2.2 A 6 6 0 0 0 12 3 Z"
      />
    }
  >
    {texts.map((text) => (
      <p key={text}>{text}</p>
    ))}
  </Popout>
)
