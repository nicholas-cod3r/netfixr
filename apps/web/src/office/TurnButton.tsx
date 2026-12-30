import { onActivate } from './activate.ts'

interface Props {
  readonly label: string
  readonly x: number
  readonly y: number
  readonly onTurn: () => void
}

/** Sits on the corner of the rack and turns it around. */
export const TurnButton = ({ label, x, y, onTurn }: Props) => (
  <g
    className="turn"
    role="button"
    tabIndex={0}
    aria-label={label}
    transform={`translate(${x} ${y})`}
    onClick={onTurn}
    onKeyDown={onActivate(onTurn)}
  >
    <title>{label}</title>
    <circle className="turn-cap" r={17} />
    {/* A box on a turntable: the arrow runs around it, in front of its lower part. */}
    <rect className="turn-box" x={-5} y={-10.5} width={10} height={17} rx={1} />
    <path
      className="turn-ring back"
      d="M 11.5 2 C 11.5 5.5 6 7.5 0 7.5 C -6 7.5 -11.5 5.5 -11.5 2"
    />
    <path
      className="turn-ring"
      d="M 7 -2.2 C 10 -1.2 11.5 0.4 11.5 2 C 11.5 5.5 6 7.5 0 7.5 C -6 7.5 -11.5 5.5 -11.5 2 C -11.5 0.6 -10.5 -0.6 -9 -1.4"
    />
    <path className="turn-tip" d="M -12 -4.8 L -5.6 -2.6 L -9.6 2 Z" />
  </g>
)
