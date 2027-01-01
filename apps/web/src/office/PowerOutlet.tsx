import type { PlacedDevice } from './layout.ts'
import { WallPlate } from './WallPlate.tsx'

interface Props {
  readonly placed: PlacedDevice
}

export const PowerOutlet = ({ placed }: Props) => (
  <WallPlate className="power-outlet" placed={placed}>
    {(width) => (
      <text x={width / 2} y={21} textAnchor="middle">
        {placed.device.label}
      </text>
    )}
  </WallPlate>
)
