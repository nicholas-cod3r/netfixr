import type { Messages } from '../i18n/messages.ts'
import type { PlacedDevice, Point, RackSide } from './layout.ts'
import { PowerOutlet } from './PowerOutlet.tsx'
import { RackDevice } from './RackDevice.tsx'
import { Tester } from './Tester.tsx'
import { WallSocket } from './WallSocket.tsx'
import { Workstation } from './Workstation.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly side: RackSide
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
}

/** The body of a device. Ports are drawn separately, on top, because cables attach to them. */
export const DeviceShape = ({ placed, side, t, onUse, onPressPower }: Props) => {
  switch (placed.device.kind) {
    case 'workstation':
      return <Workstation placed={placed} t={t} onUse={onUse} onPressPower={onPressPower} />
    case 'wallSocket':
      return <WallSocket placed={placed} />
    case 'powerOutlet':
      return <PowerOutlet placed={placed} />
    case 'testerMain':
    case 'testerRemote':
      return <Tester placed={placed} kind={placed.device.kind} lamps={placed.device.lamps!} t={t} />
    case 'patchPanel':
    case 'switch':
    case 'router':
    case 'ups':
    case 'powerStrip':
      return <RackDevice placed={placed} side={side} t={t} onPressPower={onPressPower} />
  }
}
