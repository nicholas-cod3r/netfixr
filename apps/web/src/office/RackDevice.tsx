import { RACK, RACK_HOLES, RACK_UNIT, type PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

const Screw = ({ x, y }: { readonly x: number; readonly y: number }) => (
  <g className="screw">
    <circle cx={x} cy={y} r={5} />
    <path d={`M ${x - 3} ${y} H ${x + 3} M ${x} ${y - 3} V ${y + 3}`} />
  </g>
)

/** Rack equipment is held by the top and bottom hole of its rack unit. */
const Ears = ({ y }: { readonly y: number }) => (
  <>
    {[RACK.left, RACK.right].map((x) => (
      <g key={x}>
        <rect className="ear" x={x - 13} y={y + 1} width={26} height={RACK_UNIT - 2} rx={2} />
        <Screw x={x} y={y + RACK_HOLES[0] * RACK_UNIT} />
        <Screw x={x} y={y + RACK_HOLES[2] * RACK_UNIT} />
      </g>
    ))}
  </>
)

const PatchPanel = ({ placed: { x, y, width, height, ports } }: Props) => (
  <>
    <rect className="body" x={x} y={y + 1} width={width} height={height - 2} />
    <rect className="panel-lip" x={x} y={y + height - 9} width={width} height={8} />
    {/* Jacks sit in blocks of four, below a paper strip that somebody has written on. */}
    {ports
      .filter((_, index) => index % 4 === 0)
      .map((first) => (
        <g key={first.port.id}>
          <rect
            className="panel-block"
            x={first.x - 23}
            y={y + 7}
            width={196}
            height={height - 18}
            rx={2}
          />
          <rect className="label-strip" x={first.x - 19} y={y + 10} width={188} height={17} />
        </g>
      ))}
    {ports.map(({ port, x: portX }) => (
      <text key={port.id} className="handwriting" x={portX} y={y + 23} textAnchor="middle">
        {port.label}
      </text>
    ))}
  </>
)

const Switch = ({ placed: { device, x, y, width, height, ports } }: Props) => (
  <>
    <rect className="body" x={x} y={y + 1} width={width} height={height - 2} rx={3} />
    <rect className="accent" x={x} y={y + 1} width={8} height={height - 2} />
    <text x={x + 20} y={y + 26}>
      {device.label}
    </text>
    <circle className="power" cx={x + 25} cy={y + 44} r={3.5} />
    <text className="print" x={x + 34} y={y + 48}>
      PWR
    </text>
    <path className="vents" d={`M ${x + 20} ${y + 60} h 70 M ${x + 20} ${y + 66} h 70`} />
    {ports.map(({ port, x: portX }) => (
      <text key={port.id} className="print" x={portX} y={y + 24} textAnchor="middle">
        {port.label}
      </text>
    ))}
  </>
)

/** Stands on its own feet, with its back and antennas to the player. */
const Router = ({ placed: { device, x, y, height, ports } }: Props) => (
  <>
    {[x + 46, x + 304].map((footX) => (
      <rect
        key={footX}
        className="foot"
        x={footX}
        y={y + height - 8}
        width={30}
        height={8}
        rx={2}
      />
    ))}
    {[x + 44, x + 334].map((antennaX) => (
      <g key={antennaX}>
        <rect className="antenna" x={antennaX - 5} y={y - 52} width={10} height={72} rx={5} />
        <rect className="antenna-joint" x={antennaX - 7} y={y + 12} width={14} height={12} rx={2} />
      </g>
    ))}
    <rect className="body" x={x + 20} y={y + 16} width={340} height={height - 22} rx={12} />
    <text x={x + 40} y={y + 50}>
      {device.label}
    </text>
    <circle className="power-jack" cx={x + 270} cy={y + 46} r={8} />
    <circle className="power-pin" cx={x + 270} cy={y + 46} r={2.5} />
    <text className="print" x={x + 270} y={y + 32} textAnchor="middle">
      12V
    </text>
    <circle className="power" cx={x + 318} cy={y + 46} r={3.5} />
    {ports.map(({ port, x: portX, y: portY }) => (
      <text key={port.id} className="print" x={portX + 24} y={portY + 4}>
        {port.label}
      </text>
    ))}
  </>
)

export const RackDevice = ({ placed }: Props) => {
  const { kind } = placed.device
  return (
    <g className={`device rack-device ${kind}`}>
      {kind !== 'router' && <Ears y={placed.y} />}
      {kind === 'patchPanel' && <PatchPanel placed={placed} />}
      {kind === 'switch' && <Switch placed={placed} />}
      {kind === 'router' && <Router placed={placed} />}
    </g>
  )
}
