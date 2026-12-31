import { endSpot } from '../cabling/cable-path.ts'
import { BEYOND } from './Backdrop.tsx'
import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
}

/** The fibre hangs down from the ceiling, which is out of sight however tall the window is. */
export const FibreEntry = ({ placed: { ports } }: Props) =>
  ports.map((placed) => (
    <path
      key={placed.port.id}
      className="fibre-from-ceiling"
      d={`M ${placed.x} ${-BEYOND} V ${endSpot(placed, 'captive', true).y}`}
    />
  ))
