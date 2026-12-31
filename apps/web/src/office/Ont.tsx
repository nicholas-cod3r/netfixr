import type { VisibleDevice } from '@netfixr/engine'
import type { Messages } from '../i18n/messages.ts'
import type { PlacedDevice, RackSide } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
  readonly side: RackSide
  readonly t: Messages
}

type LampLook = 'off' | 'on' | 'blinking' | 'alarm'

/**
 * PON lights up when the ONT is registered with the internet provider, and blinks until then. LOS (loss
 * of signal) tells that no light arrives.
 */
const readLamps = ({ ont }: VisibleDevice): readonly (readonly [string, LampLook])[] => [
  ['POWER', ont ? 'on' : 'off'],
  ['PON', ont === 'online' ? 'on' : ont === 'registering' ? 'blinking' : 'off'],
  ['LOS', ont === 'lost' ? 'alarm' : 'off'],
]

/** The box of the internet provider on the wall. What is printed on it tells what it is. */
export const Ont = ({ placed: { device, x, y, width, height, ports }, side, t }: Props) => {
  const lamps = readLamps(device)

  return (
    <g className="device ont" transform={`translate(${x} ${y})`}>
      <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={10} />
      <rect className="body" width={width} height={height} rx={10} />
      <text className="model" x={9} y={17}>
        GPON ONT
      </text>
      <text className="model-name" x={9} y={28}>
        Optical Network Terminal
      </text>
      <g
        role="img"
        aria-label={t.namedLamps(
          device.label,
          // One that blinks is not there yet.
          lamps.filter(([, look]) => look === 'on' || look === 'alarm').map(([name]) => name),
        )}
      >
        {lamps.map(([name, look], index) => (
          <g key={name} transform={`translate(${26 + index * 34} 42)`}>
            <circle className={`power ${look}`} r={3.5} />
            <text className="lamp-name" y={14} textAnchor="middle">
              {name}
            </text>
          </g>
        ))}
      </g>
      <text x={70} y={75} textAnchor="middle">
        {device.label}
      </text>
      {side === 'front' &&
        ports
          .filter(({ port }) => port.connector !== 'inlet')
          .map(({ port, x: portX }) => (
            <text key={port.id} className="lamp-name" x={portX - x} y={75} textAnchor="middle">
              {port.label}
            </text>
          ))}
    </g>
  )
}
