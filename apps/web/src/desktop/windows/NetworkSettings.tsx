import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import { IpFields, toInput } from '../../network/IpFields.tsx'
import type { SettingsPage } from '../desktop-state.ts'
import { NetworkIcon, networkStatuses } from '../programs.tsx'
import { EditDialog } from './EditDialog.tsx'

interface Props {
  readonly network: NetworkInfo
  readonly page: 'network' | 'ethernet'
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

export const NetworkSettings = ({ network, page, edit, live, onEdit, onPage, onSave }: Props) => {
  const { automatic, ip, mask, gateway, dns, mac, status } = network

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
    <>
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
            IP assignment: <strong>{automatic ? 'Automatic (DHCP)' : 'Manual'}</strong>
          </span>
          <button
            type="button"
            aria-label="Edit IP assignment"
            onClick={() => onEdit(toInput(network))}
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
          <dt>Physical address (MAC):</dt>
          <dd>{mac}</dd>
        </dl>
      </div>
      {edit && (
        <EditDialog
          title="Edit IP settings"
          live={live}
          onSave={() => onSave(edit)}
          onClose={() => onEdit(null)}
        >
          <IpFields typed={edit} onType={onEdit} />
        </EditDialog>
      )}
    </>
  )
}
