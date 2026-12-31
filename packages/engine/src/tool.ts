import type { Device, ToolKind } from './model.ts'
import { isTester } from './tester.ts'

export interface Tool extends Device {
  readonly kind: Exclude<ToolKind, 'patchCable'>
}

/** Carried around by the player. All other devices stay in their room. */
export const isTool = (device: Device): device is Tool =>
  isTester(device) || device.kind === 'laptop'
