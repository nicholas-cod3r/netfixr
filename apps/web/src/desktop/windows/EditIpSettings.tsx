import type { NetworkInput } from '@netfixr/engine'
import { useEffect, useRef, type SubmitEvent } from 'react'
import { IpFields } from '../../network/IpFields.tsx'

interface Props {
  readonly typed: NetworkInput
  /** Only in front of the player does it take the focus. */
  readonly live: boolean
  readonly onType: (typed: NetworkInput) => void
  /** Resolves to whether the settings were accepted. */
  readonly onSave: (input: NetworkInput) => Promise<boolean>
  readonly onClose: () => void
}

/** Covers the settings window until the settings are saved or left as they were. */
export const EditIpSettings = ({ typed, live, onType, onSave, onClose }: Props) => {
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (live) {
      // There is only something to type when the settings are made by hand.
      const { current } = form
      const field = current!.querySelector('input') ?? current!.querySelector('select')!
      field.focus()
    }
  }, [live])

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()

    if (await onSave(typed)) {
      onClose()
    }
  }

  return (
    <div className="edit-settings">
      <form
        ref={form}
        role="dialog"
        aria-label="Edit IP settings"
        onSubmit={(event) => void submit(event)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            // Otherwise the player would leave the computer.
            event.preventDefault()
            onClose()
          }
        }}
      >
        <h4>Edit IP settings</h4>
        <IpFields typed={typed} onType={onType} />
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
