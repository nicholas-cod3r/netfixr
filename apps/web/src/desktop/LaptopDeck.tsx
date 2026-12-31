import type { VisibleDevice } from '@netfixr/engine'
import type { Messages } from '../i18n/messages.ts'
import { PowerIcon } from './programs.tsx'

interface Props {
  readonly device: VisibleDevice
  readonly t: Messages
  readonly onPressPower: () => void
}

/**
 * What is seen of the lower half of the laptop that the player sits at. Only the power button: the player
 * types on a real keyboard, and cables are connected in the room.
 */
export const LaptopDeck = ({ device, t, onPressPower }: Props) => {
  const label = t.powerButton(device.label, device.powerLight)
  return (
    <div className="laptop-deck">
      <button
        type="button"
        className={device.powerLight === 'on' ? 'deck-button on' : 'deck-button'}
        aria-label={label}
        title={label}
        onClick={onPressPower}
      >
        <PowerIcon />
      </button>
    </div>
  )
}
