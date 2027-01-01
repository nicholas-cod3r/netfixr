import { describe, expect, it } from 'vitest'
import {
  close,
  findFront,
  minimize,
  moveTo,
  newDesktop,
  newHomeDesktop,
  show,
  showSettings,
  toggleMaximized,
  type DesktopChange,
} from './desktop-state.ts'

const after = (...changes: DesktopChange[]) =>
  changes.reduce((state, change) => change(state), newDesktop)

const order = (...changes: DesktopChange[]) => after(...changes).windows.map((item) => item.program)

describe('windows', () => {
  it('open once, in front of the others', () => {
    expect(order(show('terminal'))).toEqual(['terminal'])
    expect(order(show('terminal'), show('settings'))).toEqual(['terminal', 'settings'])

    expect(order(show('terminal'), show('settings'), show('terminal'))).toEqual([
      'settings',
      'terminal',
    ])
  })

  it('can be closed, and then open where they did at first', () => {
    const changes = [show('terminal'), moveTo('terminal', { x: 5, y: 6 }), close('terminal')]
    expect(order(...changes)).toEqual([])
    expect(after(...changes, show('terminal'))).toEqual(after(show('terminal')))
  })

  it('come back from the taskbar as they were', () => {
    const [moved, big] = [moveTo('terminal', { x: 5, y: 6 }), toggleMaximized('terminal')]
    const state = after(show('settings'), show('terminal'), moved, big, minimize('terminal'))
    expect(findFront(state)).toBe('settings')

    expect(show('terminal')(state).windows.at(-1)).toEqual({
      program: 'terminal',
      offset: { x: 5, y: 6 },
      minimized: false,
      maximized: true,
    })
  })

  it('change alone', () => {
    const both = after(show('settings'), show('terminal'))
    expect(toggleMaximized('settings')(both).windows[1]).toBe(both.windows[1])
  })

  it('return from full size', () =>
    expect(
      after(show('terminal'), toggleMaximized('terminal'), toggleMaximized('terminal')),
    ).toEqual(after(show('terminal'))))
})

describe('findFront', () => {
  it('finds nothing when there is nothing to be seen', () => {
    expect(findFront(newDesktop)).toBeUndefined()
    expect(findFront(after(show('terminal'), minimize('terminal')))).toBeUndefined()
  })
})

describe('showSettings', () => {
  it('opens the settings at a page', () => {
    const state = after(show('terminal'), showSettings('ethernet'))
    expect([findFront(state), state.page]).toEqual(['settings', 'ethernet'])
  })
})

it('begins with the tickets on the computer of the player', () => {
  const state = newHomeDesktop('a')
  expect([findFront(state), state.ticketId]).toEqual(['tickets', 'a'])
  expect(state.windows).toMatchObject([{ maximized: true, minimized: false }])
})
