import type { NetworkInput } from '@netfixr/engine'
import type { Point } from '../office/layout.ts'

export const programs = ['settings', 'terminal'] as const
export type Program = (typeof programs)[number]

export interface OpenWindow {
  readonly program: Program
  /** How far it has been dragged from where it opens. */
  readonly offset: Point
  readonly minimized: boolean
  readonly maximized: boolean
}

export type SettingsPage = 'network' | 'ethernet'

/** What the player has done on the screen of a computer. It has no effect outside of the screen. */
export interface DesktopState {
  /** The one in front last. */
  readonly windows: readonly OpenWindow[]
  /** What the settings window shows. */
  readonly page: SettingsPage
  /** What has been typed over the network settings, or null when they are not being edited. */
  readonly edit: NetworkInput | null
  /** The line that is being typed into the command prompt. */
  readonly input: string
}

export type DesktopChange = (state: DesktopState) => DesktopState

export const newDesktop: DesktopState = { windows: [], page: 'network', edit: null, input: '' }

/** The program that gets what is typed, if any window can be seen. */
export const findFront = ({ windows }: DesktopState): Program | undefined =>
  windows.findLast(({ minimized }) => !minimized)?.program

const without = ({ windows }: DesktopState, program: Program): readonly OpenWindow[] =>
  windows.filter((item) => item.program !== program)

/** Opens the program, or brings its window to the front. */
export const show =
  (program: Program): DesktopChange =>
  (state) => {
    const window = state.windows.find((item) => item.program === program) ?? {
      program,
      offset: { x: 0, y: 0 },
      minimized: false,
      maximized: false,
    }

    return { ...state, windows: [...without(state, program), { ...window, minimized: false }] }
  }

export const showSettings =
  (page: SettingsPage): DesktopChange =>
  (state) => ({ ...show('settings')(state), page })

export const close =
  (program: Program): DesktopChange =>
  (state) => ({ ...state, windows: without(state, program) })

const changeWindow =
  (program: Program, change: (window: OpenWindow) => Partial<OpenWindow>): DesktopChange =>
  (state) => ({
    ...state,
    windows: state.windows.map((item) =>
      item.program === program ? { ...item, ...change(item) } : item,
    ),
  })

export const minimize = (program: Program): DesktopChange =>
  changeWindow(program, () => ({ minimized: true }))

export const toggleMaximized = (program: Program): DesktopChange =>
  changeWindow(program, ({ maximized }) => ({ maximized: !maximized }))

export const moveTo = (program: Program, offset: Point): DesktopChange =>
  changeWindow(program, () => ({ offset }))
