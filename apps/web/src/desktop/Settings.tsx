import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import { useState } from 'react'
import type { SettingsPage } from './desktop-state.ts'
import { EditIpSettings } from './EditIpSettings.tsx'
import { NetworkIcon, networkStatuses } from './programs.tsx'

interface Props {
  readonly network: NetworkInfo
  readonly page: SettingsPage
  readonly onPage: (page: SettingsPage) => void
  /** Resolves to whether the settings were accepted. */
  readonly onSave: (input: NetworkInput) => Promise<boolean>
}

const details: Readonly<Record<NetworkInfo['status'], string>> = {
  connected: 'You are connected to the internet',
  noInternet: 'This device is connected to a network, but cannot reach the internet',
  disconnected: 'The network cable is unplugged, or the device at its other end does not respond',
  conflict: 'Another device on this network has the same IP address',
}

/** The content of the settings window. There are only as many pages as the tickets need. */
export const Settings = ({ network, page, onPage, onSave }: Props) => {
  const [editing, setEditing] = useState(false)
  const { ip, mask, gateway, status } = network

  const summary = (
    <div className={`settings-status ${status}`}>
      <NetworkIcon status={status} />
      <p>
        <strong>{networkStatuses[status]}</strong>
        <span>{details[status]}</span>
      </p>
    </div>
  )

  if (page === 'network') {
    return (
      <div className="settings-page">
        <h3>Network &amp; internet</h3>
        {summary}
        <button type="button" className="settings-row" onClick={() => onPage('ethernet')}>
          <span>
            <strong>Ethernet</strong>
            <small>IP address, subnet mask and gateway</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </div>
    )
  }

  return (
    <div className="settings-page">
      <h3>
        <button type="button" onClick={() => onPage('network')}>
          Network &amp; internet
        </button>
        <span aria-hidden="true">›</span> Ethernet
      </h3>
      {summary}
      <div className="settings-row">
        <span>
          IP assignment: <strong>Manual</strong>
        </span>
        <button type="button" aria-label="Edit IP assignment" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>
      <dl className="settings-row">
        <dt>IPv4 address:</dt>
        <dd>{ip}</dd>
        <dt>IPv4 subnet mask:</dt>
        <dd>{mask}</dd>
        <dt>IPv4 default gateway:</dt>
        <dd>{gateway}</dd>
      </dl>
      {editing && (
        <EditIpSettings network={network} onSave={onSave} onClose={() => setEditing(false)} />
      )}
    </div>
  )
}
