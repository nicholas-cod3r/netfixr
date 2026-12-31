import type { Messages } from '../i18n/messages.ts'
import { LAPTOP_SIZE, LaptopBase, LaptopLid, LaptopShadow } from '../tools/LaptopShape.tsx'
import { middleOf } from './activate.ts'
import type { PlacedDevice, Point } from './layout.ts'
import { PowerButton } from './PowerButton.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
}

/** The player's own computer, which stands wherever it was put. */
export const Laptop = ({ placed: { device, x, y }, t, onUse, onPressPower }: Props) => (
  <g className="device laptop" transform={`translate(${x} ${y})`}>
    <LaptopShadow />
    <LaptopBase name={device.label} />
    <g
      className="laptop-screen"
      role="button"
      tabIndex={0}
      aria-label={t.openTerminal(device.label)}
      onClick={(event) => onUse(middleOf(event.currentTarget))}
      onKeyDown={(event) => event.key === 'Enter' && onUse(middleOf(event.currentTarget))}
    >
      <LaptopLid lit={device.powerLight === 'on'} />
    </g>
    <PowerButton device={device} t={t} {...LAPTOP_SIZE.button} radius={7} onPress={onPressPower} />
  </g>
)
