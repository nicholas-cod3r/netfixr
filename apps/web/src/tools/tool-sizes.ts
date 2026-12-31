import type { DeviceKind, ToolKind } from '@netfixr/engine'
import { LAPTOP_SIZE } from './LaptopShape.tsx'
import { TESTER_SIZES } from './TesterShape.tsx'

/** The spare cable as it lies coiled up. `plugs` are the middles of its two plugs. */
export const COILED_CABLE = {
  width: 120,
  height: 72,
  plugs: [
    { x: 15, y: 24 },
    { x: 105, y: 24 },
  ],
} as const

export const TOOL_SIZES: Readonly<Record<ToolKind, { width: number; height: number }>> = {
  ...TESTER_SIZES,
  laptop: LAPTOP_SIZE,
  patchCable: COILED_CABLE,
}

/** All tools but the cable, which is drawn in a different way. */
export type ToolDeviceKind = Exclude<ToolKind, 'patchCable'>

export const isToolKind = (kind: DeviceKind): kind is ToolDeviceKind => kind in TOOL_SIZES
