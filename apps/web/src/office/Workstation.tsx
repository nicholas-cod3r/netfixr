import type { Messages } from '../i18n/messages.ts'
import type { PlacedDevice, Point } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
  readonly t: Messages
  readonly onUse: (position: Point) => void
}

const middleOf = (element: Element): Point => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

/** A desk with a monitor. The computer stands below with its back to the player, where the ports are. */
export const Workstation = ({ placed: { device, x, y }, t, onUse }: Props) => (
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
      <rect className="bezel" x={20} width={170} height={108} rx={7} />
      <rect className="glass" x={27} y={7} width={156} height={87} rx={2} />
      <path className="glare" d="M 27 7 H 105 L 60 94 H 27 Z" />
      <text x={105} y={56} textAnchor="middle">
        {device.label}
      </text>
      <circle className="power" cx={105} cy={101} r={2.5} />
    </g>
    <path className="keyboard" d="M 48 141 H 152 L 158 150 H 42 Z" />
    <rect className="keyboard" x={172} y={141} width={14} height={9} rx={4} />
    <path className="mug" d="M 224 122 H 246 V 146 Q 246 150 242 150 H 228 Q 224 150 224 146 Z" />
    <path className="mug-handle" d="M 246 128 h 4 a 7 7 0 0 1 0 14 h -4" />

    <rect className="desk-top" y={150} width={300} height={12} rx={2} />
    <rect className="desk-leg" x={10} y={162} width={12} height={158} />
    <rect className="desk-leg" x={278} y={162} width={12} height={158} />
    <rect className="desk-leg" x={36} y={170} width={96} height={54} rx={2} />
    <rect className="handle" x={70} y={194} width={28} height={5} rx={2} />

    <rect className="case" x={168} y={182} width={94} height={132} rx={4} />
    <rect className="case-inset" x={176} y={190} width={50} height={30} rx={2} />
    <circle className="grille" cx={213} cy={205} r={11} />
    <circle className="grille" cx={213} cy={205} r={6} />
    <path className="case-slot" d="M 181 197 h 14 v 9 l -3 4 h -8 l -3 -4 Z" />
    <rect className="case-inset" x={176} y={226} width={78} height={50} rx={2} />
    <path
      className="case-slot"
      d="M 182 233 h 9 v 5 h -9 Z M 182 242 h 9 v 5 h -9 Z M 182 251 h 9 v 5 h -9 Z M 182 260 h 9 v 5 h -9 Z"
    />
    <path className="vents" d="M 182 284 H 248 M 182 291 H 248 M 182 298 H 248 M 182 305 H 248" />
    <rect className="case-foot" x={176} y={314} width={16} height={6} />
    <rect className="case-foot" x={238} y={314} width={16} height={6} />
  </g>
)
