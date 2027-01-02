import type { Command, LineFault, PortRef, VisibleDevice } from '@netfixr/engine'
import { useState } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { Popout } from '../ui/Popout.tsx'

type Order = Extract<Command, { type: 'callTechnician' }>

interface ChoiceProps<Value extends string> {
  readonly name: string
  readonly label: string
  readonly options: readonly { readonly value: Value; readonly label: string }[]
  readonly chosen: Value | null
  readonly onChoose: (value: Value) => void
}

const Choice = <Value extends string>(props: ChoiceProps<Value>) => (
  <fieldset className="choice">
    <legend>{props.label}</legend>
    {props.options.map(({ value, label }) => (
      <label key={value}>
        <input
          type="radio"
          name={props.name}
          checked={value === props.chosen}
          onChange={() => props.onChoose(value)}
        />
        {label}
      </label>
    ))}
  </fieldset>
)

interface FormProps {
  readonly devices: readonly VisibleDevice[]
  readonly t: Messages
  readonly onOrder: (order: Order) => void
}

interface Line {
  /** Unique within the room. */
  readonly value: string
  readonly label: string
  readonly port: PortRef
}

/** The lines that run inside the walls can be told by the sockets and patch panels where they end. */
const findLines = (devices: readonly VisibleDevice[]): Line[] =>
  devices
    .filter(({ kind }) => kind === 'wallSocket' || kind === 'patchPanel')
    .flatMap(({ id: deviceId, ports }) =>
      ports.map(({ id: portId, label }) => ({
        value: `${deviceId}/${portId}`,
        label,
        port: { deviceId, portId },
      })),
    )

const OrderForm = ({ devices, t, onOrder }: FormProps) => {
  const [line, setLine] = useState<string | null>(null)
  const [fault, setFault] = useState<LineFault | null>(null)
  const lines = findLines(devices)
  const port = lines.find(({ value }) => value === line)?.port
  const order: Order | null = port && fault ? { type: 'callTechnician', port, fault } : null

  return (
    <form
      aria-label={t.callTechnician}
      onSubmit={(event) => {
        event.preventDefault()

        if (order) {
          onOrder(order)
        }
      }}
    >
      <Choice name="line" label={t.whichLine} options={lines} chosen={line} onChoose={setLine} />
      <Choice
        name="fault"
        label={t.whichFault}
        options={(['brokenWire', 'shortCircuit', 'swappedWires'] as const).map((value) => ({
          value,
          label: t.faults[value],
        }))}
        chosen={fault}
        onChoose={setFault}
      />
      <button type="submit" className="primary" disabled={!order}>
        {t.requestRepair}
      </button>
    </form>
  )
}

interface Props extends FormProps {
  readonly open: boolean
  readonly onToggle: () => void
}

/** Does what the player cannot, but has to be told what is wrong. */
export const Technician = ({ open, onToggle, ...form }: Props) => (
  <Popout
    label={form.t.callTechnician}
    title={form.t.callTechnician}
    closeLabel={form.t.close}
    className="order"
    open={open}
    onToggle={onToggle}
    icon={
      // Somebody in a hard hat.
      <>
        <path className="overalls" d="M 3.5 22 c 0 -5 3.5 -6.5 8.5 -6.5 s 8.5 1.5 8.5 6.5 Z" />
        <circle className="face" cx={12} cy={10.5} r={4.6} />
        <path className="hat" d="M 5.8 9 a 6.2 6.4 0 0 1 12.4 0 Z M 4.4 9 h 15.2 M 12 2.6 v 3.6" />
      </>
    }
  >
    <OrderForm {...form} />
  </Popout>
)
