import type { PowerPhase } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import type { PlacedDevice, Point, RackSide } from './layout.ts'
import { FibreEntry } from './FibreEntry.tsx'
import { Laptop } from './Laptop.tsx'
import { Ont } from './Ont.tsx'
import { PowerOutlet } from './PowerOutlet.tsx'
import { Printer } from './Printer.tsx'
import { RackDevice } from './RackDevice.tsx'
import { Tester } from './Tester.tsx'
import { WallSocket } from './WallSocket.tsx'
import { Workstation } from './Workstation.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly side: RackSide
  readonly phase: PowerPhase | undefined
  /** Printers only, just as what happens to their pages. */
  readonly isPrinting: boolean
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
  readonly onDiscardPages: () => void
}

/** The body of a device. Ports are drawn separately, on top, because cables attach to them. */
export const DeviceShape = ({
  placed,
  side,
  phase,
  isPrinting,
  t,
  onUse,
  onPressPower,
  onDiscardPages,
}: Props) => {
  switch (placed.device.kind) {
    case 'workstation':
      return <Workstation placed={placed} t={t} onUse={onUse} onPressPower={onPressPower} />
    case 'laptop':
      return <Laptop placed={placed} t={t} onUse={onUse} onPressPower={onPressPower} />
    case 'printer':
      return (
        <Printer
          placed={placed}
          phase={phase}
          isPrinting={isPrinting}
          t={t}
          onUse={onUse}
          onPressPower={onPressPower}
          onDiscardPages={onDiscardPages}
        />
      )
    case 'ont':
      return <Ont placed={placed} side={side} t={t} />
    case 'fibreEntry':
      return <FibreEntry placed={placed} />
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
