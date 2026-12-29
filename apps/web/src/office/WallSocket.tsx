import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

export const WallSocket = ({ placed: { device, x, y, width, height } }: Props) => (
  <g className="device wall-socket" transform={`translate(${x} ${y})`}>
    <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={8} />
    <rect className="plate" width={width} height={height} rx={8} />
    <rect className="plate-inset" x={8} y={8} width={width - 16} height={height - 16} rx={4} />
    <rect className="label-strip" x={18} y={15} width={width - 36} height={19} rx={2} />
    <text x={width / 2} y={29} textAnchor="middle">
      {device.label}
    </text>
  </g>
)
