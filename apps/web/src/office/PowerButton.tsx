import type { VisibleDevice } from '@netfixr/engine'
import type { Messages } from '../i18n/messages.ts'
import { onActivate } from './activate.ts'

interface Props {
  readonly device: VisibleDevice
  readonly t: Messages
  readonly x: number
  readonly y: number
  readonly radius: number
  readonly onPress: () => void
}

/** A round button with the usual symbol, which is lit while the device is on. */
export const PowerButton = ({ device, t, x, y, radius, onPress }: Props) => {
  const label = t.powerButton(device.label, device.powerLight)
  return (
    <g
      className={`power-button ${device.powerLight}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      transform={`translate(${x} ${y}) scale(${radius / 16})`}
      onClick={onPress}
      onKeyDown={onActivate(onPress)}
    >
      <title>{label}</title>
      <circle className="button-cap" r={16} />
      <path className="power-symbol" d="M -5.5 -6 a 8.2 8.2 0 1 0 11 0 M 0 -10.5 v 10" />
    </g>
  )
}
