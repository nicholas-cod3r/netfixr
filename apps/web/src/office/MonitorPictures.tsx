import type { VisibleDevice } from '@netfixr/engine'
import type { ReactNode } from 'react'
import { LAPTOP_SIZE } from '../tools/LaptopShape.tsx'
import { GLASS, SCENE, type PlacedDevice } from './layout.ts'

/** How wide a picture is before it is scaled down: about as wide as in front of the player. */
const monitor = { glass: GLASS, pictureWidth: 1048 }
const laptop = { glass: LAPTOP_SIZE.glass, pictureWidth: 1116 }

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
    {devices.map(({ device, x, y }) => {
      const { glass, pictureWidth } = device.kind === 'laptop' ? laptop : monitor
      const scale = glass.width / pictureWidth
      return (
        <div
          key={device.id}
          style={{
            left: x + glass.x,
            top: y + glass.y - SCENE.top,
            width: pictureWidth,
            height: glass.height / scale,
            transform: `scale(${scale})`,
          }}
        >
          {renderScreen(device)}
        </div>
      )
    })}
  </div>
)
