import type { Messages } from '../i18n/messages.ts'

interface Props {
  readonly text: string
  readonly t: Messages
}

/** What the user has not written, but the player has to know. */
export const Briefing = ({ text, t }: Props) => (
  <p className="briefing">
    <strong>{t.briefing}</strong> {text}
  </p>
)
