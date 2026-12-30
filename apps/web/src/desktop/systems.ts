import type { OperatingSystem } from '@netfixr/engine'
import type { ComponentType } from 'react'
import type { DesktopProps } from './desktop-props.ts'
import { LinuxDesktop } from './linux/LinuxDesktop.tsx'
import { LinuxIcon } from './linux/LinuxIcon.tsx'
import { StartIcon } from './windows/StartIcon.tsx'
import { WindowsDesktop } from './windows/WindowsDesktop.tsx'

interface SystemLook {
  readonly Desktop: ComponentType<DesktopProps>
  /** Its sign, shown while the computer starts. */
  readonly Icon: ComponentType
}

/** The only place that knows every system. What they have in common must not depend on any of them. */
export const systems: Readonly<Record<OperatingSystem, SystemLook>> = {
  windows: { Desktop: WindowsDesktop, Icon: StartIcon },
  linux: { Desktop: LinuxDesktop, Icon: LinuxIcon },
}
