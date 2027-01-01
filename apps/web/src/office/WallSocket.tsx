import type { PlacedDevice } from './layout.ts'
import { WallPlate } from './WallPlate.tsx'

interface Props {
  readonly placed: PlacedDevice
}

/** Every jack has a label of its own: the same as at the other end of its line, on the patch panel. */
export const WallSocket = ({ placed }: Props) => (
  <WallPlate className="wall-socket" placed={placed}>
    {(width, height) => (
      <>
        <rect className="plate-inset" x={8} y={8} width={width - 16} height={height - 16} rx={4} />
        {placed.ports.map(({ port, x }) => (
          <g key={port.id} transform={`translate(${(x - placed.x) / placed.scale} 0)`}>
            <rect className="label-strip" x={-22} y={17} width={44} height={21} rx={2} />
            <text y={33} textAnchor="middle">
              {port.label}
            </text>
          </g>
        ))}
      </>
    )}
  </WallPlate>
)
