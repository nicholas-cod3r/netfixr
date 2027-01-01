import type { Reservation, RouterInfo, RouterInput } from '@netfixr/engine'
import { useState, type SubmitEvent } from 'react'

/** What has been typed over the settings. */
export type RouterEdit = Partial<RouterInput>

interface Props {
  readonly label: string
  readonly settings: RouterInfo
  readonly edit: RouterEdit
  readonly onEdit: (edit: RouterEdit) => void
  /** Resolves to whether the settings were accepted. */
  readonly onSave: (input: RouterInput) => Promise<boolean>
}

/** The page on which a router is set up. There is only as much of it as the tickets need. */
export const RouterPage = ({ label, settings, edit, onEdit, onSave }: Props) => {
  const [saved, setSaved] = useState(false)
  const { online, internetIp, devices, dhcp } = settings

  const typed: RouterInput = {
    ip: settings.ip,
    mask: settings.mask,
    dhcp: dhcp.enabled,
    first: dhcp.first,
    last: dhcp.last,
    reservations: settings.reservations,
    ...edit,
  }

  const { reservations } = typed

  const change = (part: RouterEdit): void => {
    setSaved(false)
    onEdit({ ...edit, ...part })
  }

  const changeReservation = (index: number, part: Partial<Reservation>): void =>
    change({
      reservations: reservations.map((item, other) =>
        other === index ? { ...item, ...part } : item,
      ),
    })

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()

    if (await onSave(typed)) {
      onEdit({})
      setSaved(true)
    }
  }

  const drawField = (name: 'ip' | 'mask' | 'first' | 'last', text: string, disabled = false) => (
    <label>
      {text}
      <input
        autoComplete="off"
        maxLength={50}
        spellCheck={false}
        disabled={disabled}
        value={typed[name]}
        onChange={(event) => change({ [name]: event.target.value })}
      />
    </label>
  )

  const drawReservationField = (name: 'mac' | 'ip', text: string, index: number) => (
    <input
      aria-label={`${text} of reservation ${index + 1}`}
      autoComplete="off"
      maxLength={50}
      spellCheck={false}
      disabled={!typed.dhcp}
      value={reservations[index]![name]}
      onChange={(event) => changeReservation(index, { [name]: event.target.value })}
    />
  )

  return (
    <div className="site device-site">
      <header>
        <strong>Wireless router</strong>
        <span>{label}</span>
      </header>
      <section>
        <h3>Internet (WAN)</h3>
        <dl>
          <dt>Status</dt>
          <dd className={online ? 'good' : 'bad'}>{online ? 'Connected' : 'Not connected'}</dd>
          <dt>Public IP address</dt>
          <dd>
            {internetIp || 'None. Check the cable in the WAN port and the device of the provider.'}
          </dd>
        </dl>
        <p>
          All devices of the local network share this one address on the internet. The router
          translates between it and their own addresses (NAT).
        </p>
      </section>
      <form onSubmit={(event) => void submit(event)}>
        <section>
          <h3>Local network (LAN)</h3>
          {drawField('ip', 'IP address of the router')}
          {drawField('mask', 'Subnet mask')}
        </section>
        <section>
          <h3>Automatic addresses (DHCP server)</h3>
          <label className="check">
            <input
              type="checkbox"
              checked={typed.dhcp}
              onChange={(event) => change({ dhcp: event.target.checked })}
            />
            Give an address to every device that asks for one
          </label>
          {drawField('first', 'First address', !typed.dhcp)}
          {drawField('last', 'Last address', !typed.dhcp)}
          <p>
            A device asks for an address when it starts or gets connected. Until then it keeps the
            one that it has.
          </p>
        </section>
        <section>
          <h3>Devices</h3>
          {devices.length === 0 ? (
            <p>No devices have been found.</p>
          ) : (
            <table aria-label="Devices">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>MAC address</th>
                  <th>IP address</th>
                  <th>Type</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {devices.map(({ mac, name, ip, automatic }) => (
                  <tr key={`${mac} ${ip}`}>
                    <td>{name}</td>
                    <td>{mac}</td>
                    <td>{ip}</td>
                    <td>{automatic ? 'DHCP' : 'Static'}</td>
                    <td>
                      {automatic && (
                        <button
                          type="button"
                          aria-label={`Reserve the address of ${name}`}
                          disabled={!typed.dhcp || reservations.some((item) => item.mac === mac)}
                          onClick={() => change({ reservations: [...reservations, { mac, ip }] })}
                        >
                          Reserve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p>
            A static address has been set by hand on the device itself. If such a device is turned
            off or not connected, it is missing from this list.
          </p>
        </section>
        <section>
          <h3>Address reservations</h3>
          <p>
            The device with this MAC address always gets the same IP address, and no other device
            gets it.
          </p>
          {reservations.length > 0 && (
            <table aria-label="Address reservations">
              <thead>
                <tr>
                  <th>MAC address</th>
                  <th>IP address</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {reservations.map((_item, index) => (
                  <tr key={index}>
                    <td>{drawReservationField('mac', 'MAC address', index)}</td>
                    <td>{drawReservationField('ip', 'IP address', index)}</td>
                    <td>
                      <button
                        type="button"
                        aria-label={`Remove reservation ${index + 1}`}
                        disabled={!typed.dhcp}
                        onClick={() =>
                          change({
                            reservations: reservations.filter((_other, other) => other !== index),
                          })
                        }
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <button
            type="button"
            className="add"
            disabled={!typed.dhcp}
            onClick={() => change({ reservations: [...reservations, { mac: '', ip: '' }] })}
          >
            Add reservation
          </button>
        </section>
        <footer>
          <button type="submit" className="primary">
            Save
          </button>
          <button type="button" onClick={() => onEdit({})}>
            Undo changes
          </button>
          <output>{saved && 'The settings have been saved.'}</output>
        </footer>
      </form>
    </div>
  )
}
