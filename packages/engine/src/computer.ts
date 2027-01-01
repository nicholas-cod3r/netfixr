import type { Device, OperatingSystem } from './model.ts'

export interface Computer extends Device {
  readonly kind: 'workstation' | 'laptop'
}

export const isComputer = (device: Device): device is Computer =>
  device.kind === 'workstation' || device.kind === 'laptop'

export const systemOf = (device: Device): OperatingSystem => device.system ?? 'windows'

/** An address that a router has given does not outlive the system that has asked for it. */
const settingsOf = ({
  automatic,
  network,
  printer,
}: Pick<Device, 'automatic' | 'network' | 'printer'>) => ({
  automatic,
  network: automatic ? undefined : network,
  printer,
})

/** The computer with its other system running, and the present one waiting with its own settings. */
export const withOtherSystem = (device: Device): Device => {
  const { otherSystem } = device

  return otherSystem
    ? {
        ...device,
        ...settingsOf(otherSystem),
        system: otherSystem.system,
        otherSystem: { ...settingsOf(device), system: systemOf(device) },
      }
    : device
}

/** The computer as it starts when nobody chooses: one with two systems starts Windows. */
export const withDefaultSystem = (device: Device): Device =>
  device.otherSystem?.system === 'windows' ? withOtherSystem(device) : device
