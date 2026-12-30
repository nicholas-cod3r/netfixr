import type { VisibleDevice } from '@netfixr/engine'
import type { ReactNode } from 'react'
import { GLASS, SCENE, type PlacedDevice } from './layout.ts'

/** How wide a picture is before it is scaled down: about as wide as in front of the player. */
const PICTURE_WIDTH = 1048
const SCALE = GLASS.width / PICTURE_WIDTH

interface Props {
  readonly devices: readonly PlacedDevice[]
  /** What the monitor of a computer shows, or null when it is dark. */
  readonly renderScreen: (device: VisibleDevice) => ReactNode
}

/**
 * What the monitors in the room show. It lies behind the drawing, where the glass is transparent, so
 * that cables can hang in front of it. It is not inside of the drawing, because Safari puts such
 * content in the wrong place.
 */
export const MonitorPictures = ({ devices, renderScreen }: Props) => (
  <div className="monitor-pictures" aria-hidden="true" inert>
    {devices.map(({ device, x, y }) => (
      <div
        key={device.id}
        style={{
          left: x + GLASS.x,
          top: y + GLASS.y - SCENE.top,
          width: PICTURE_WIDTH,
          height: GLASS.height / SCALE,
          transform: `scale(${SCALE})`,
        }}
      >
        {renderScreen(device)}
      </div>
    ))}
  </div>
)
