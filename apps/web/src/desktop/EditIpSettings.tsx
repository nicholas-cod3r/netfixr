import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'

const fields = [
  ['ip', 'IP address'],
  ['mask', 'Subnet mask'],
  ['gateway', 'Gateway'],
] as const

interface Props {
  readonly network: NetworkInfo
  /** Resolves to whether the settings were accepted. */
  readonly onSave: (input: NetworkInput) => Promise<boolean>
  readonly onClose: () => void
}

/** Covers the settings window until the settings are saved or left as they were. */
export const EditIpSettings = ({ network: { ip, mask, gateway }, onSave, onClose }: Props) => {
  const [typed, setTyped] = useState<NetworkInput>({ ip, mask, gateway })
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => form.current!.querySelector('input')!.focus(), [])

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
        {fields.map(([name, label]) => (
          <label key={name}>
            {label}
            <input
              autoComplete="off"
              maxLength={50}
              spellCheck={false}
              value={typed[name]}
              onChange={(event) => setTyped({ ...typed, [name]: event.target.value })}
            />
          </label>
        ))}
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
