import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import type { SettingsPage } from '../desktop-state.ts'
import { EditIpSettings } from './EditIpSettings.tsx'
import { NetworkIcon, networkStatuses } from '../programs.tsx'

interface Props {
  readonly network: NetworkInfo
  readonly page: SettingsPage
  /** What has been typed over the settings, or null when they are not being edited. */
  readonly edit: NetworkInput | null
  readonly live: boolean
  readonly onEdit: (edit: NetworkInput | null) => void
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
export const Settings = ({ network, page, edit, live, onEdit, onPage, onSave }: Props) => {
  const { ip, mask, gateway, dns, status } = network
  const [preferredDns = '', alternateDns = ''] = dns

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
            <small>IP address, subnet mask, gateway and DNS servers</small>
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
        <button
          type="button"
          aria-label="Edit IP assignment"
          onClick={() => onEdit({ ip, mask, gateway, preferredDns, alternateDns })}
        >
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
        <dt>IPv4 DNS servers:</dt>
        <dd>{dns.join(', ')}</dd>
      </dl>
      {edit && (
        <EditIpSettings
          typed={edit}
          live={live}
          onType={onEdit}
          onSave={onSave}
          onClose={() => onEdit(null)}
        />
      )}
    </div>
  )
}
