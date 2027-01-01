import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import { useState, type SubmitEvent } from 'react'
import { IpFields, toInput } from '../network/IpFields.tsx'
import { printerStatuses } from './printer-status.ts'

interface Props {
  readonly network: NetworkInfo
  readonly isPrinting: boolean
  /** Resolves to whether the settings were accepted. */
  readonly onConfigure: (input: NetworkInput) => Promise<boolean>
}

/** What the small touch screen of the printer shows. It is in English, as the computers are. */
export const PrinterPanel = ({ network, isPrinting, onConfigure }: Props) => {
  /** What has been typed over the settings, or null when they are not being edited. */
  const [typed, setTyped] = useState<NetworkInput | null>(null)

  if (!typed) {
    const { mac, automatic, ip, mask, gateway, status } = network

    return (
      <div className="printer-panel">
        <h3>{isPrinting ? 'Printing…' : 'Ready'}</h3>
        <dl>
          <dt>Network</dt>
          <dd>{printerStatuses[status]}</dd>
          <dt>IP assignment</dt>
          <dd>{automatic ? 'Automatic (DHCP)' : 'Manual'}</dd>
          <dt>IP address</dt>
          <dd>{ip || '–'}</dd>
          <dt>Subnet mask</dt>
          <dd>{mask || '–'}</dd>
          <dt>Gateway</dt>
          <dd>{gateway || '–'}</dd>
          <dt>MAC address</dt>
          <dd>{mac}</dd>
        </dl>
        <button type="button" onClick={() => setTyped(toInput(network))}>
          Network settings
        </button>
      </div>
    )
  }

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()

    if (await onConfigure(typed)) {
      setTyped(null)
    }
  }

  return (
    <form
      className="printer-panel"
      aria-label="Network settings"
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          // Otherwise the player would leave the printer.
          event.preventDefault()
          setTyped(null)
        }
      }}
    >
      <h3>Network settings</h3>
      <IpFields typed={typed} withoutDns onType={setTyped} />
      <div className="edit-buttons">
        <button type="submit" className="primary">
          Save
        </button>
        <button type="button" onClick={() => setTyped(null)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
