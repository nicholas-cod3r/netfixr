import { useEffect, useRef } from 'react'
import type { Messages } from '../i18n/messages.ts'

interface Props {
  /** The ticket has been solved. */
  readonly solved: boolean
  readonly t: Messages
  readonly onRestart: () => void
  readonly onCancel: () => void
}

/** Covers the program until the player has decided whether to give up what has been done so far, or to solve a ticket again. */
export const RestartQuestion = ({ solved, t, onRestart, onCancel }: Props) => {
  const cancel = useRef<HTMLButtonElement>(null)

  // The choice that loses nothing.
  useEffect(() => cancel.current!.focus(), [])

  return (
    <div className="edit-settings">
      <form
        role="alertdialog"
        aria-labelledby="restart-title"
        aria-describedby="restart-text"
        onSubmit={(event) => {
          event.preventDefault()
          onRestart()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            // Otherwise the player would leave the computer.
            event.preventDefault()
            onCancel()
          }
        }}
      >
        <h4 id="restart-title">{t.restartQuestion}</h4>
        <p id="restart-text">{solved ? t.restartSolvedWarning : t.restartWarning}</p>
        <div className="edit-buttons">
          <button type="submit" className="primary">
            {t.startOver}
          </button>
          <button ref={cancel} type="button" onClick={onCancel}>
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  )
}
