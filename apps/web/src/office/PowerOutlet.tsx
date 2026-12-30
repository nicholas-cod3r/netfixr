import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

export const PowerOutlet = ({ placed: { device, x, y, width, height } }: Props) => (
  <g className="device power-outlet" transform={`translate(${x} ${y})`}>
    <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={8} />
    <rect className="plate" width={width} height={height} rx={8} />
    <text x={width / 2} y={19} textAnchor="middle">
      {device.label}
    </text>
  </g>
)
