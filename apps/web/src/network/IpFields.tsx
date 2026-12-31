import type { NetworkInfo, NetworkInput } from '@netfixr/engine'

const fields = [
  ['ip', 'IP address'],
  ['mask', 'Subnet mask'],
  ['gateway', 'Gateway'],
  ['preferredDns', 'Preferred DNS'],
  ['alternateDns', 'Alternate DNS'],
] as const

/** The settings as they can be edited. */
export const toInput = ({ automatic, ip, mask, gateway, dns }: NetworkInfo): NetworkInput => {
  const [preferredDns = '', alternateDns = ''] = dns
  return { automatic, ip, mask, gateway, preferredDns, alternateDns }
}

interface Props {
  readonly typed: NetworkInput
  /** For devices that never look up a name. */
  readonly withoutDns?: boolean
  readonly onType: (typed: NetworkInput) => void
}

/** The network settings of a device, for a form that saves them. */
export const IpFields = ({ typed, withoutDns, onType }: Props) => (
  <>
    <label>
      IP assignment
      <select
        value={typed.automatic ? 'automatic' : 'manual'}
        onChange={(event) => onType({ ...typed, automatic: event.target.value === 'automatic' })}
      >
        <option value="automatic">Automatic (DHCP)</option>
        <option value="manual">Manual</option>
      </select>
    </label>
    {!typed.automatic &&
      fields
        .filter(([name]) => !withoutDns || !name.endsWith('Dns'))
        .map(([name, label]) => (
          <label key={name}>
            {label}
            <input
              autoComplete="off"
              maxLength={50}
              spellCheck={false}
              value={typed[name]}
              onChange={(event) => onType({ ...typed, [name]: event.target.value })}
            />
          </label>
        ))}
  </>
)
