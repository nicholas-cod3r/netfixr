import { endSpot } from '../cabling/cable-path.ts'
import { Rj45Plug } from '../cabling/Rj45.tsx'
import { COILED_CABLE } from './tool-sizes.ts'

const [left, right] = COILED_CABLE.plugs
const exit = endSpot(left, 'rj45', false).y

/** The turns of the coil, not quite on top of each other. */
const turns = [
  { x: 58, y: 37, rx: 24, ry: 25 },
  { x: 62, y: 35, rx: 24, ry: 24 },
  { x: 60, y: 37, rx: 17, ry: 18 },
]

export const CoiledCable = () => (
  <g className="cable cable-spare">
    {[
      ...turns.map(
        ({ x, y, rx, ry }) =>
          `M ${x - rx} ${y} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0`,
      ),
      `M ${left.x} ${exit} C ${left.x} 72, 36 70, 48 59`,
      `M ${right.x} ${exit} C ${right.x} 72, 84 70, 72 59`,
    ].map((d) => (
      <g key={d}>
        <path className="cable-edge" d={d} />
        <path d={d} />
      </g>
    ))}
    {[left, right].map(({ x, y }) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <Rj45Plug pluggedIn={false} />
      </g>
    ))}
  </g>
)
