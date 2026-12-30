import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

/** Every jack has a label of its own: the same as at the other end of its line, on the patch panel. */
export const WallSocket = ({ placed: { x, y, width, height, ports } }: Props) => (
  <g className="device wall-socket" transform={`translate(${x} ${y})`}>
    <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={8} />
    <rect className="plate" width={width} height={height} rx={8} />
    <rect className="plate-inset" x={8} y={8} width={width - 16} height={height - 16} rx={4} />
    {ports.map(({ port, x: portX }) => (
      <g key={port.id} transform={`translate(${portX - x} 0)`}>
        <rect className="label-strip" x={-22} y={15} width={44} height={19} rx={2} />
        <text y={29} textAnchor="middle">
          {port.label}
        </text>
      </g>
    ))}
  </g>
)
