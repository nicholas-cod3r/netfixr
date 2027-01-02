import { findLinkLight, type LinkLight } from './activity.ts'
import type {
  Cable,
  CableEnd,
  Connector,
  Device,
  DeviceKind,
  GameState,
  Hint,
  NetworkInfo,
  OntPhase,
  OperatingSystem,
  TerminalEntry,
  ToolKind,
  WaitingOnt,
  WaitingPage,
  WaitingPing,
  WaitingPrinter,
} from './model.ts'
import { isComputer, systemOf } from './computer.ts'
import { observeBrowser, observeRouterPage, type VisibleBrowser } from './browser.ts'
import { canWrite, listPaths, readFile } from './files.ts'
import { describeNetwork } from './network-info.ts'
import { findWaitingOnts } from './ont.ts'
import { findWaitingPings } from './ping.ts'
import { connectorOf, findPowerLight, hasRocker, isRunning, type PowerLight } from './power.ts'
import {
  describePrinter,
  findWaitingPages,
  findWaitingPrinters,
  type PrinterInfo,
} from './printing.ts'
import type { RouterInfo } from './router-settings.ts'
import { findLamps, isTester } from './tester.ts'
import { promptOf, terminalOf } from './terminal.ts'
import { isTool } from './tool.ts'
import { findCableAt } from './topology.ts'

export interface VisiblePort {
  readonly id: string
  readonly label: string
  readonly connector: Connector
  /** Link light; null on ports that have none: passive ones, testers and those for power. */
  readonly led: LinkLight | null
  readonly occupied: boolean
}

/** A file that the player is editing. */
export interface VisibleEditor {
  readonly path: string
  /** As it was last saved. */
  readonly text: string
  /** It does not exist until it is saved. */
  readonly isNew: boolean
  readonly writable: boolean
}

export interface VisibleTerminal {
  readonly entries: readonly TerminalEntry[]
  readonly prompt: string
  /** Linux only: where the player is, and what there is on the computer. Directories end with a slash. */
  readonly files?: { readonly directory: string; readonly paths: readonly string[] }
  readonly editor?: VisibleEditor
  /** A command has not finished yet, so there is no prompt. */
  readonly running?: true
}

export interface VisibleDesktop {
  readonly system: OperatingSystem
  /** The one that can be chosen instead while the computer starts. */
  readonly otherSystem?: OperatingSystem
  readonly terminal: VisibleTerminal
  readonly network: NetworkInfo
  /** Left out until something is opened in it. */
  readonly browser?: VisibleBrowser
  /** Left out until one is added. */
  readonly printer?: PrinterInfo
  /** Differs after every start: whatever was open before is gone. */
  readonly starts: number
}

export interface VisiblePanel {
  readonly network: NetworkInfo
  /** Differs after every start, as on a computer. */
  readonly starts: number
}

export interface VisibleDevice {
  readonly id: string
  readonly kind: DeviceKind
  readonly label: string
  /** Routers only: the address printed on it, which need not be the one it has. */
  readonly sticker?: string
  readonly ports: readonly VisiblePort[]
  /** Null on devices without a power light. */
  readonly powerLight: PowerLight | null
  readonly powerButton: boolean
  /** The position of the rocker switch, or null on devices without one. */
  readonly rocker: 'on' | 'off' | null
  /** Present only on running computers: what can be seen by using them. */
  readonly desktop?: VisibleDesktop
  /** Present only on running printers: what they show on their own small screen. */
  readonly panel?: VisiblePanel
  /** Routers only, when their page has been opened without a computer. */
  readonly routerPage?: RouterInfo
  /** Printers only, when pages lie on them: the names of the computers on these, that on top last. */
  readonly printedPages?: readonly string[]
  /** Present only on a running ONT: what its lamps tell. */
  readonly ont?: OntPhase
  /** Cable testers only: the lamps of the wires 1 to 8. */
  readonly lamps?: readonly boolean[]
}

export interface VisibleTool {
  readonly id: string
  readonly kind: ToolKind
  /** Null for a cable, which has no name on it. */
  readonly label: string | null
  /** Null while it is in the bag. */
  readonly roomId: string | null
}

export interface VisibleCable {
  readonly id: string
  readonly kind: Exclude<Cable['kind'], 'fixed'>
  /** Present only on a cable that the player carries around. */
  readonly spare?: true
  readonly ends: readonly [CableEnd, CableEnd]
}

/** What the player can perceive from the current room. This is all the UI ever receives. */
export interface VisibleState {
  readonly rooms: readonly { readonly id: string }[]
  readonly currentRoomId: string
  readonly devices: readonly VisibleDevice[]
  readonly cables: readonly VisibleCable[]
  /** What the player carries around. Those in the current room are among the devices and cables as well. */
  readonly tools: readonly VisibleTool[]
  /** In any room, as the time passes for all of them. */
  readonly waiting: readonly (WaitingOnt | WaitingPage | WaitingPing | WaitingPrinter)[]
  /** What the player was told last. Left out until a tip is asked for. */
  readonly hint?: Hint
}

const observeDesktop = (state: GameState, device: Device): VisibleDesktop => {
  const browser = observeBrowser(state, device)
  const printer = describePrinter(state, device)

  return {
    system: systemOf(device),
    ...(device.otherSystem ? { otherSystem: device.otherSystem.system } : {}),
    terminal: observeTerminal(state, device),
    network: describeNetwork(state, device),
    ...(browser ? { browser } : {}),
    ...(printer ? { printer } : {}),
    starts: state.starts[device.id] ?? 0,
  }
}

const observeTerminal = (state: GameState, device: Device): VisibleTerminal => {
  const { entries, editor, directory, ping } = terminalOf(state, device)

  const terminal: VisibleTerminal = {
    entries,
    prompt: promptOf(state, device),
    ...(device.system === 'linux' ? { files: { directory, paths: listPaths(state, device) } } : {}),
    ...(ping ? { running: true } : {}),
  }

  if (!editor) {
    return terminal
  }

  const { path, asRoot } = editor
  const text = readFile(state, device, path)
  return {
    ...terminal,
    editor: {
      path,
      text: text ?? '',
      isNew: text === undefined,
      writable: canWrite(path, asRoot),
    },
  }
}

const withRouterPage = (state: GameState, device: Device): Pick<VisibleDevice, 'routerPage'> => {
  const routerPage = observeRouterPage(state, device)
  return routerPage ? { routerPage } : {}
}

/** Every field is copied by name, so a new field in the model stays hidden until it is added here. */
export const observe = (state: GameState): VisibleState => ({
  rooms: state.rooms.map(({ id }) => ({ id })),
  currentRoomId: state.currentRoomId,
  devices: state.devices
    .filter((device) => device.roomId === state.currentRoomId)
    .map((device) => ({
      id: device.id,
      kind: device.kind,
      label: device.label,
      ...(device.sticker ? { sticker: device.sticker } : {}),
      ports: device.ports
        .filter((port) => !port.concealed)
        .map((port) => {
          const ref = { deviceId: device.id, portId: port.id }
          const connector = connectorOf(port)
          const hasLed = connector === 'rj45' && port.through === undefined && !isTester(device)
          return {
            id: port.id,
            label: port.label,
            connector,
            led: hasLed ? findLinkLight(state, ref) : null,
            occupied: findCableAt(state, ref) !== undefined,
          }
        }),
      powerLight: findPowerLight(state, device),
      powerButton: device.on !== undefined && !hasRocker(device),
      rocker: hasRocker(device) ? (device.on ? 'on' : 'off') : null,
      ...(isComputer(device) && isRunning(state, device)
        ? { desktop: observeDesktop(state, device) }
        : {}),
      ...(device.kind === 'printer' && isRunning(state, device)
        ? {
            panel: {
              network: describeNetwork(state, device),
              starts: state.starts[device.id] ?? 0,
            },
          }
        : {}),
      ...withRouterPage(state, device),
      ...(state.printedPages[device.id] ? { printedPages: state.printedPages[device.id] } : {}),
      ...(state.onts[device.id] ? { ont: state.onts[device.id] } : {}),
      ...(isTester(device) ? { lamps: findLamps(state, device) } : {}),
    })),
  cables: state.cables.flatMap(({ id, kind, roomId, ends, spare }) =>
    kind !== 'fixed' && roomId === state.currentRoomId
      ? [{ id, kind, ends, ...(spare ? { spare } : {}) }]
      : [],
  ),
  tools: [
    ...state.devices
      .filter(isTool)
      .map(({ id, kind, label, roomId }) => ({ id, kind, label, roomId: roomId ?? null })),
    ...state.cables
      .filter((cable) => cable.spare)
      .map(({ id, roomId }) => ({
        id,
        kind: 'patchCable' as const,
        label: null,
        roomId: roomId ?? null,
      })),
  ],
  waiting: [
    ...findWaitingOnts(state),
    ...findWaitingPings(state),
    ...findWaitingPages(state),
    ...findWaitingPrinters(state),
  ],
  ...(state.hint ? { hint: state.hint } : {}),
})
