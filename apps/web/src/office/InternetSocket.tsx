import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

/** Where the line of the internet provider comes out of the wall. */
export const InternetSocket = ({ placed: { x, y, width, height, ports } }: Props) => (
  <g className="device wall-socket internet-socket" transform={`translate(${x} ${y})`}>
    <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={8} />
    <rect className="plate" width={width} height={height} rx={8} />
    <rect className="plate-inset" x={8} y={8} width={width - 16} height={height - 16} rx={4} />
    <path
      className="globe"
      d="M 21 14 a 9 9 0 1 0 0.01 0 Z M 12 23 H 30 M 21 14 c -6 5 -6 13 0 18 M 21 14 c 6 5 6 13 0 18"
    />
    {ports.map(({ port }) => (
      <text key={port.id} x={34} y={27}>
        {port.label}
      </text>
    ))}
  </g>
)
