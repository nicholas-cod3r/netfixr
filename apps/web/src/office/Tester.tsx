import type { TesterKind, VisibleDevice } from '@netfixr/engine'
import type { Messages } from '../i18n/messages.ts'
import { TesterShape } from '../tools/TesterShape.tsx'
import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly placed: PlacedDevice
  readonly kind: TesterKind
  readonly lamps: NonNullable<VisibleDevice['lamps']>
  readonly t: Messages
}

export const Tester = ({ placed: { device, x, y, width, height }, kind, lamps, t }: Props) => (
  <g className={`device tester ${kind}`} transform={`translate(${x} ${y})`}>
    <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={13} />
    <TesterShape
      kind={kind}
      name={device.label}
      lamps={lamps}
      lampsLabel={t.lamps(device.label, lamps)}
    />
  </g>
)
