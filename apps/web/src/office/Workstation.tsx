import type { Messages } from '../i18n/messages.ts'
import { middleOf } from './activate.ts'
import { CASE_MIDDLE, GLASS, type PlacedDevice, type Point } from './layout.ts'
import { PowerButton } from './PowerButton.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
}

/** The frame of the monitor around the glass. */
const BEZEL =
  'M 27 0 H 183 Q 190 0 190 7 V 101 Q 190 108 183 108 H 27 Q 20 108 20 101 V 7 Q 20 0 27 0 Z ' +
  `M ${GLASS.x} ${GLASS.y} v ${GLASS.height} h ${GLASS.width} v ${-GLASS.height} Z`

/** A desk with a monitor. The computer stands below with its back to the player, where the ports are. */
export const Workstation = ({
  placed: { device, x, y, mirrored },
  t,
  onUse,
  onPressPower,
}: Props) => (
  <g className="device workstation" transform={`translate(${x} ${y})`}>
    <g
      className="screen"
      role="button"
      tabIndex={0}
      aria-label={t.openTerminal(device.label)}
      onClick={(event) => onUse(middleOf(event.currentTarget))}
      onKeyDown={(event) => event.key === 'Enter' && onUse(middleOf(event.currentTarget))}
    >
      <path className="stand" d="M 92 104 H 118 L 122 132 H 88 Z" />
      <rect className="stand" x={68} y={130} width={74} height={6} rx={3} />
      <path className="bezel" d={BEZEL} />
      <rect
        className={device.powerLight === 'on' ? 'glass' : 'glass dark'}
        x={GLASS.x}
        y={GLASS.y}
        width={GLASS.width}
        height={GLASS.height}
      />
      {/* The monitor has its own power: without a picture it is on standby. */}
      <circle
        className={device.powerLight === 'on' ? 'power on' : 'power battery'}
        cx={105}
        cy={101}
        r={2.5}
      />
    </g>
    <path className="keyboard" d="M 48 141 H 152 L 158 150 H 42 Z" />
    <rect className="keyboard" x={172} y={141} width={14} height={9} rx={4} />
    <path className="mug" d="M 224 122 H 246 V 146 Q 246 150 242 150 H 228 Q 224 150 224 146 Z" />
    <path className="mug-handle" d="M 246 128 h 4 a 7 7 0 0 1 0 14 h -4" />

    <rect className="desk-top" y={150} width={300} height={12} rx={2} />
    <rect className="desk-leg" x={10} y={162} width={12} height={158} />
    <rect className="desk-leg" x={278} y={162} width={12} height={158} />
    <rect className="desk-leg" x={36} y={170} width={96} height={54} rx={2} />
    <rect className="label-strip" x={52} y={176} width={64} height={18} rx={2} />
    <text className="sticker" x={84} y={189} textAnchor="middle">
      {device.label}
    </text>
    <rect className="handle" x={70} y={206} width={28} height={5} rx={2} />

    <rect className="case" x={168} y={182} width={94} height={132} rx={4} />
    <rect className="case-inset" x={175} y={191} width={80} height={32} rx={2} />
    <rect className="case-inset" x={176} y={228} width={78} height={48} rx={2} />
    <path
      className="case-slot"
      transform={`translate(${mirrored ? 182 : 239} 0)`}
      d="M 0 233 h 9 v 5 h -9 Z M 0 242 h 9 v 5 h -9 Z M 0 251 h 9 v 5 h -9 Z M 0 260 h 9 v 5 h -9 Z"
    />
    <path className="vents" d="M 180 284 H 250 M 180 291 H 250 M 180 298 H 250 M 180 305 H 250" />
    <PowerButton
      device={device}
      t={t}
      x={mirrored ? 2 * CASE_MIDDLE - 194 : 194}
      y={207}
      radius={13}
      onPress={onPressPower}
    />
    <rect className="case-foot" x={176} y={314} width={16} height={6} />
    <rect className="case-foot" x={238} y={314} width={16} height={6} />
  </g>
)
