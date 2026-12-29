import type { Messages } from '../i18n/messages.ts'
import type { PlacedDevice, Point } from './layout.ts'
import { RackDevice } from './RackDevice.tsx'
import { WallSocket } from './WallSocket.tsx'
import { Workstation } from './Workstation.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly t: Messages
  readonly onUse: (position: Point) => void
}

/** The body of a device. Ports are drawn separately, on top, because cables attach to them. */
export const DeviceShape = ({ placed, t, onUse }: Props) => {
  switch (placed.device.kind) {
    case 'workstation':
      return <Workstation placed={placed} t={t} onUse={onUse} />
    case 'wallSocket':
      return <WallSocket placed={placed} />
    case 'patchPanel':
    case 'switch':
    case 'router':
      return <RackDevice placed={placed} />
  }
}
