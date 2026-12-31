import type { Messages } from '../i18n/messages.ts'
import { RACK, RACK_HOLES, RACK_UNIT, type PlacedDevice, type RackSide } from './layout.ts'
import { PowerButton } from './PowerButton.tsx'
import { RockerSwitch } from './RockerSwitch.tsx'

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
    <circle className={`power ${device.powerLight}`} cx={x + 25} cy={y + 41} r={3.5} />
    <text className="print" x={x + 34} y={y + 45}>
      PWR
    </text>
    <path className="vents" d={`M ${x + 20} ${y + 57} h 70 M ${x + 20} ${y + 63} h 70`} />
    {ports
      .filter(({ port }) => port.connector === 'rj45')
      .map(({ port, x: portX }) => (
        <text key={port.id} className="print" x={portX} y={y + 24} textAnchor="middle">
          {port.label}
        </text>
      ))}
  </>
)

/** Stands on its own feet, whichever side it is seen from. */
const RouterBody = ({
  placed: { device, x, y, height },
  labelX,
}: Props & { readonly labelX: number }) => (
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
    <text x={x + labelX} y={y + 48}>
      {device.label}
    </text>
  </>
)

/** At the rear there is room for the sticker of the manufacturer. */
const RouterRear = ({ placed }: Props) => {
  const { device, x, y } = placed

  return (
    <>
      <RouterBody placed={placed} labelX={40} />
      {device.sticker !== undefined && (
        <>
          <rect className="label-strip" x={x + 110} y={y + 31} width={94} height={24} rx={2} />
          <text className="print" x={x + 157} y={y + 47} textAnchor="middle">
            {device.sticker}
          </text>
        </>
      )}
    </>
  )
}

const Router = ({ placed }: Props) => (
  <>
    {/* On the left, the cable to the internet would hang over it. */}
    <RouterBody placed={placed} labelX={291} />
    <circle
      className={`power ${placed.device.powerLight}`}
      cx={placed.x + 349}
      cy={placed.y + 43}
      r={3.5}
    />
    {placed.ports
      .filter(({ port }) => port.connector === 'rj45')
      .map(({ port, x: portX, y: portY }) => (
        <text key={port.id} className="print" x={portX + 24} y={portY + 4}>
          {port.label}
        </text>
      ))}
  </>
)

interface ControlProps extends Props {
  readonly t: Messages
  readonly onPressPower: () => void
}

const Ups = ({ placed: { device, x, y, width, height }, t, onPressPower }: ControlProps) => (
  <>
    <rect className="body" x={x} y={y + 1} width={width} height={height - 2} rx={3} />
    <text x={x + 20} y={y + 44}>
      {device.label}
    </text>
    <path
      className="vents"
      d={[22, 32, 42, 52].map((line) => `M ${x + 110} ${y + line} h 210`).join(' ')}
    />
    {/* The gauge shows the charge of the battery; the light tells where the power comes from. */}
    <rect className="gauge" x={x + 350} y={y + 20} width={84} height={34} rx={3} />
    {device.powerLight !== 'off' &&
      [0, 1, 2, 3].map((bar) => (
        <rect
          key={bar}
          className="gauge-bar"
          x={x + 358 + bar * 18}
          y={y + 27}
          width={14}
          height={20}
        />
      ))}
    <PowerButton device={device} t={t} x={x + 490} y={y + 37} radius={16} onPress={onPressPower} />
  </>
)

/** The back of a device that is mounted at the front: a plain box without ears. */
const Rear = ({
  placed: { device, x, y, width, height, ports },
  t,
  onPressPower,
}: ControlProps) => (
  <>
    <rect className="body" x={x} y={y + 1} width={width} height={height - 2} rx={2} />
    {device.kind === 'switch' && (
      <>
        <text x={x + 20} y={y + 44}>
          {device.label}
        </text>
        <path
          className="vents"
          d={[20, 28, 36, 44, 52].map((line) => `M ${x + 110} ${y + line} h 240`).join(' ')}
        />
      </>
    )}
    {device.kind === 'patchPanel' &&
      // The cables from the walls, clamped to the back of the jacks.
      ports.map(({ port, x: portX }) => (
        <g key={port.id}>
          <rect className="clamp" x={portX - 15} y={y + 20} width={30} height={26} rx={2} />
          <path className="wall-cable" d={`M ${portX} ${y + 40} V ${y + height + 18}`} />
        </g>
      ))}
    {device.kind === 'patchPanel' && (
      <path
        className="wall-cable bundle"
        d={`M ${x + 140} ${y + height + 20} H ${RACK.right - 38} V ${y}`}
      />
    )}
    {device.kind === 'ups' && (
      <text x={x + 110} y={y + 44}>
        {device.label}
      </text>
    )}
    {device.kind === 'powerStrip' && (
      <>
        <text x={x + 418} y={y + 60}>
          {device.label}
        </text>
        <RockerSwitch device={device} t={t} x={x + 485} y={y + 38} onPress={onPressPower} />
      </>
    )}
  </>
)

interface RackDeviceProps extends ControlProps {
  readonly side: RackSide
}

export const RackDevice = ({ placed, side, t, onPressPower }: RackDeviceProps) => {
  const { kind } = placed.device

  if (kind === 'router') {
    return (
      <g className="device rack-device router">
        {side === 'front' ? <Router placed={placed} /> : <RouterRear placed={placed} />}
      </g>
    )
  }

  return (
    <g className={`device rack-device ${kind}`}>
      {side === 'front' ? (
        <>
          <Ears y={placed.y} />
          {kind === 'patchPanel' && <PatchPanel placed={placed} />}
          {kind === 'switch' && <Switch placed={placed} />}
          {kind === 'ups' && <Ups placed={placed} t={t} onPressPower={onPressPower} />}
        </>
      ) : (
        <Rear placed={placed} t={t} onPressPower={onPressPower} />
      )}
    </g>
  )
}
