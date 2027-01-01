import { useEffect, useRef, type ReactNode, type SubmitEvent } from 'react'

interface Props {
  readonly title: string
  /** Only in front of the player does it take the focus. */
  readonly live: boolean
  readonly children: ReactNode
  /** Resolves to whether the settings were accepted. */
  readonly onSave: () => Promise<boolean>
  readonly onClose: () => void
}

/** Covers the settings window until the settings are saved or left as they were. */
export const EditDialog = ({ title, live, children, onSave, onClose }: Props) => {
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (live) {
      // There may be nothing to type, only to choose.
      const { current } = form
      const field = current!.querySelector('input') ?? current!.querySelector('select')!
      field.focus()
    }
  }, [live])

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()

    if (await onSave()) {
      onClose()
    }
  }

  return (
    <div className="edit-settings">
      <form
        ref={form}
        role="dialog"
        aria-label={title}
        onSubmit={(event) => void submit(event)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            // Otherwise the player would leave the computer.
            event.preventDefault()
            onClose()
          }
        }}
      >
        <h4>{title}</h4>
        {children}
        <div className="edit-buttons">
          <button type="submit" className="primary">
            Save
          </button>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
