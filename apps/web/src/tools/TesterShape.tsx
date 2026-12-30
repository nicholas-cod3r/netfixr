import type { DeviceKind, TesterKind } from '@netfixr/engine'
import type { CSSProperties } from 'react'

export const isTesterKind = (kind: DeviceKind): kind is TesterKind =>
  kind === 'testerMain' || kind === 'testerRemote'

/** The main half has the battery and the switch, so it is the larger one. `jack` is its middle. */
export const TESTER_SIZES: Readonly<
  Record<TesterKind, { width: number; height: number; jack: { x: number; y: number } }>
> = {
  testerMain: { width: 154, height: 74, jack: { x: 126, y: 32 } },
  testerRemote: { width: 122, height: 50, jack: { x: 101, y: 27 } },
}

interface LampProps {
  readonly wire: number
  readonly lit: boolean
}

/**
 * Lights up in turn with the others, as the tester goes through the wires. That needs all eight to start
 * at the same time, so they are drawn anew, by their key, whenever one of them changes.
 */
const Lamp = ({ wire, lit }: LampProps) => (
  <circle
    className={lit ? 'lamp lit' : 'lamp'}
    style={{ '--step': wire - 1 } as CSSProperties}
    r={4}
  />
)

interface Props {
  readonly kind: TesterKind
  readonly name: string
  readonly lamps: readonly boolean[]
  /** What the lamps tell. Left out where the tester is only a picture. */
  readonly lampsLabel?: string
}

const MainHalf = ({ name, lamps, lampsLabel }: Omit<Props, 'kind'>) => (
  <>
    {/* A thick rubber case, for a tool that is dropped now and then. */}
    <rect className="tester-case" width={154} height={74} rx={12} />
    <rect className="body" x={5} y={5} width={144} height={64} rx={8} />
    <rect className="tester-face" x={9} y={9} width={95} height={31} rx={4} />
    <g key={lamps.join()} role="img" aria-label={lampsLabel}>
      {lamps.map((lit, index) => (
        <g key={index} transform={`translate(${15.5 + index * 11.8} 0)`}>
          <text className="lamp-number" y={20} textAnchor="middle">
            {index + 1}
          </text>
          <g transform="translate(0 30)">
            <Lamp wire={index + 1} lit={lit} />
          </g>
        </g>
      ))}
    </g>
    <text className="tester-name" x={11} y={59}>
      {name}
    </text>
    <circle className="power on" cx={74} cy={55} r={4} />
    {/* The slide switch is always on. */}
    <rect className="tester-switch" x={85} y={49} width={22} height={12} rx={3} />
    <rect className="tester-slider" x={96} y={50.5} width={9.5} height={9} rx={2} />
    <path className="tester-grip" d="M 116 57 h 24 M 116 62 h 24" />
  </>
)

const RemoteHalf = ({ name, lamps, lampsLabel }: Omit<Props, 'kind'>) => (
  <>
    <rect className="body" width={122} height={50} rx={16} />
    <rect className="tester-face" x={8} y={5} width={72} height={28} rx={4} />
    <g key={lamps.join()} role="img" aria-label={lampsLabel}>
      {lamps.map((lit, index) => (
        <g
          key={index}
          transform={`translate(${14.5 + (index % 4) * 17} ${index < 4 ? 12.5 : 25.5})`}
        >
          <text className="lamp-number" y={3} textAnchor="middle">
            {index + 1}
          </text>
          <g transform="translate(8 0)">
            <Lamp wire={index + 1} lit={lit} />
          </g>
        </g>
      ))}
    </g>
    <text className="tester-name" x={14} y={44}>
      {name}
    </text>
  </>
)

/** One half of the cable tester, without its jack. */
export const TesterShape = ({ kind, ...half }: Props) =>
  kind === 'testerMain' ? <MainHalf {...half} /> : <RemoteHalf {...half} />
