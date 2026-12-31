import type { LinkLight } from '@netfixr/engine'
import type { CSSProperties } from 'react'

/** RJ45 parts, drawn around their own centre. Eight contacts each, like the real ones. */

const contacts = [-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25, 8.75]

/** Wire colours in T568B order: [wire, stripe]. */
const wires = [
  '#f3a15c',
  '#e8710a',
  '#8fd19e',
  '#2563c9',
  '#8fb4ee',
  '#1f9d55',
  '#c9a27e',
  '#7a4a21',
]

interface JackProps {
  readonly led: LinkLight | null
  /** Shifts the blinking, so that neighbouring lights do not blink together. */
  readonly index: number
  /** For a thin device: the light is beside the opening and not above it. */
  readonly low?: boolean
}

export const Rj45Jack = ({ led, index, low = false }: JackProps) => (
  <>
    <rect
      className="jack-frame"
      {...(low
        ? { x: -16, y: -11, width: 40, height: 24 }
        : { x: -17, y: -18, width: 34, height: 32 })}
      rx={2}
    />
    {led !== null && (
      <rect
        className={`led ${led}`}
        style={{ '--shift': `${(index % 7) * 0.19}s` } as CSSProperties}
        {...(low
          ? { x: 15.5, y: -7, width: 6, height: 15 }
          : { x: -14, y: -16, width: 11, height: 5 })}
        rx={1}
      />
    )}
    <path
      className="jack-opening"
      d="M -13 -9 H 13 V 5 H 7 V 8 H 4 V 11 H -4 V 8 H -7 V 5 H -13 Z"
    />
    {contacts.map((x) => (
      <line key={x} className="contact" x1={x} x2={x} y1={-9} y2={-4} />
    ))}
  </>
)

interface PlugProps {
  readonly pluggedIn: boolean
}

export const Rj45Plug = ({ pluggedIn }: PlugProps) =>
  pluggedIn ? (
    // Seen from behind: the clear body fills the jack, the latch and the boot face the player.
    <>
      <rect className="plug-body" x={-12} y={-8} width={24} height={13} rx={1} />
      <rect className="plug-latch" x={-4} y={3} width={8} height={7} rx={1} />
      <path className="plug-boot" d="M -8 -5 H 8 L 6 15 H -6 Z" />
      <path className="plug-ribs" d="M -6 1 H 6 M -5.5 5 H 5.5 M -5 9 H 5" />
    </>
  ) : (
    // Seen from above: gold contacts at the tip and the coloured wires through the clear body.
    <>
      <rect className="plug-body" x={-12} y={-22} width={24} height={30} rx={2} />
      {contacts.map((x, index) => (
        <g key={x}>
          <line x1={x} x2={x} y1={-13} y2={7} stroke={wires[index]} strokeWidth={1.8} />
          <line className="contact" x1={x} x2={x} y1={-21} y2={-13} />
        </g>
      ))}
      <rect className="plug-latch" x={-4} y={-8} width={8} height={17} rx={1} />
      <path className="plug-boot" d="M -10 8 H 10 L 6 24 H -6 Z" />
      <path className="plug-ribs" d="M -8 12 H 8 M -7 16 H 7 M -6 20 H 6" />
    </>
  )
