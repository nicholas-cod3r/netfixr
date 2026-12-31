import type { VisibleTool } from '@netfixr/engine'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENE, type Point } from '../office/layout.ts'
import { pointer } from '../test-support/render-room.ts'
import { CarriedTool } from './CarriedTool.tsx'
import { TESTER_SIZES } from './TesterShape.tsx'
import { COILED_CABLE } from './tool-sizes.ts'
import { TOOL_BAG_ID, useCarry, type Carry } from './use-carry.ts'

const tool: VisibleTool = { id: 't', kind: 'testerMain', label: 'MASTER', roomId: null }
const spare: VisibleTool = { id: 's', kind: 'patchCable', label: null, roomId: null }
const { width, height } = TESTER_SIZES.testerMain
const inRoom: Point = { x: 400, y: 300 }

const onPlace = vi.fn<(id: string) => Promise<void>>()
const onLayDown = vi.fn()
const onPack = vi.fn<(id: string) => Promise<void>>()
const roomUp = vi.fn()
/** Gets the latest result of the hook. */
const report = vi.fn<(carry: Carry) => void>()
const latest = (): Carry => report.mock.lastCall![0]
/** Gets what the room is told about a cable that is dropped. */
const dropped = vi.fn<(intoBag: boolean) => void>()
let isOverBag = false

const Office = ({ roomId }: { roomId: string }) => {
  const scene = useRef<HTMLDivElement>(null)
  const carry = useCarry({ scene, roomId, onLayDown, onPlace, onPack })
  report(carry)
  return (
    <div
      ref={(box) => {
        if (box) {
          // One pixel is one scene unit.
          box.getBoundingClientRect = () => new DOMRect(0, 0, SCENE.width, SCENE.height)
        }

        scene.current = box
      }}
      onPointerUp={roomUp}
    >
      <div data-drawer={TOOL_BAG_ID}>
        <button {...carry.handlersFor(tool, null)}>in the bag</button>
        <button {...carry.handlersFor(spare, null)}>spare cable</button>
      </div>
      <button
        onPointerMove={(event) => carry.cable.hold(spare, event)}
        onPointerUp={(event) => dropped(carry.cable.drop(spare, event))}
        onPointerCancel={carry.cable.letGo}
      >
        plug
      </button>
      <button {...carry.handlersFor(tool, inRoom)}>in the room</button>
      <CarriedTool carried={carry.carried} />
    </div>
  )
}

const setup = () => {
  const result = render(<Office roomId="a" />)
  return {
    visit: (roomId: string) => result.rerender(<Office roomId={roomId} />),
    /** Whether the tool is drawn in the hand of the player. */
    inHand: () => result.container.querySelector('.carried') !== null,
  }
}

const item = (name: 'in the bag' | 'in the room' | 'spare cable' | 'plug') =>
  screen.getByRole('button', { name })

const press = (target: Element, from: Point, to: Point): void => {
  pointer('pointerDown', target, from)
  pointer('pointerMove', target, to)
}

beforeEach(() => {
  isOverBag = false
  onPlace.mockReset().mockResolvedValue(undefined)
  onPack.mockReset().mockResolvedValue(undefined)
  onLayDown.mockClear()
  dropped.mockClear()
  roomUp.mockClear()

  // jsdom has no layout, so it cannot tell what is under the pointer.
  document.elementFromPoint = () => (isOverBag ? item('in the bag') : item('in the room'))
})

afterEach(cleanup)

it('puts a tool from the bag where it is dropped, held in its middle', async () => {
  const { inHand } = setup()
  press(item('in the bag'), { x: 10, y: 100 }, { x: 500, y: 200 })
  expect(inHand()).toBe(true)
  expect(onPlace).not.toHaveBeenCalled()
  pointer('pointerUp', item('in the bag'), { x: 500, y: 200 })
  // Until the room shows it.
  expect(inHand()).toBe(true)
  await act(async () => undefined)
  expect(inHand()).toBe(false)
  expect(onPlace.mock.calls).toEqual([['t']])
  expect(latest().spots).toEqual({ t: { x: 500 - width / 2, y: 200 - height / 2 } })
  expect(latest().wasDragged()).toBe(true)
})

it('leaves a tool in the bag that is dropped there again', async () => {
  const { inHand } = setup()
  isOverBag = true
  press(item('in the bag'), { x: 10, y: 100 }, { x: 30, y: 100 })
  expect(inHand()).toBe(true)
  pointer('pointerUp', item('in the bag'), { x: 30, y: 100 })
  expect(inHand()).toBe(false)
  expect([onPlace.mock.calls, onPack.mock.calls, latest().spots]).toEqual([[], [], {}])
})

it('moves a tool around in the room, by the point where it is held', () => {
  const { inHand, visit } = setup()
  press(item('in the room'), { x: 410, y: 310 }, { x: 450, y: 330 })
  // The room itself shows it, with its cable.
  expect(inHand()).toBe(false)
  expect(latest().spots).toEqual({ t: { x: 440, y: 320 } })
  pointer('pointerUp', item('in the room'), { x: 460, y: 330 })
  expect(latest().spots).toEqual({ t: { x: 450, y: 320 } })
  expect([onPlace.mock.calls, onPack.mock.calls]).toEqual([[], []])
  visit('b')
  expect(latest().spots).toEqual({})
  visit('a')
  expect(latest().spots).toEqual({ t: { x: 450, y: 320 } })
})

it('packs a tool that is dropped into the bag', async () => {
  const { inHand } = setup()
  isOverBag = true
  press(item('in the room'), { x: 410, y: 310 }, { x: 10, y: 100 })
  expect(inHand()).toBe(true)
  pointer('pointerUp', item('in the room'), { x: 10, y: 100 })
  await act(async () => undefined)
  expect(inHand()).toBe(false)
  expect(onPack.mock.calls).toEqual([['t']])
  // If it cannot be packed, it is still where it was.
  expect(latest().spots).toEqual({})
})

it('follows the hand beyond the edge of the room, but does not stay there', () => {
  setup()
  press(item('in the room'), { x: 410, y: 310 }, { x: -50, y: 310 })
  expect(latest().spots).toEqual({ t: { x: -60, y: 300 } })
  pointer('pointerUp', item('in the room'), { x: -50, y: 310 })
  expect(latest().spots).toEqual({ t: { x: 0, y: 300 } })
})

it('takes a small movement for a click, which goes on to the room', () => {
  setup()
  press(item('in the room'), { x: 410, y: 310 }, { x: 412, y: 311 })
  pointer('pointerUp', item('in the room'), { x: 412, y: 311 })
  expect([latest().carried, latest().wasDragged(), latest().spots]).toEqual([null, false, {}])
  expect(roomUp).toHaveBeenCalledTimes(1)
  press(item('in the room'), { x: 410, y: 310 }, { x: 440, y: 311 })
  // Coming back to where it started is still a drag.
  pointer('pointerMove', item('in the room'), { x: 410, y: 310 })
  pointer('pointerUp', item('in the room'), { x: 410, y: 310 })
  expect(roomUp).toHaveBeenCalledTimes(1)
  expect(latest().spots).toEqual({ t: inRoom })
})

it('starts with a movement that is so quick that it leaves the tool at once', () => {
  const { inHand } = setup()
  const capture = vi.spyOn(Element.prototype, 'setPointerCapture')
  fireEvent.pointerLeave(item('in the room'))
  pointer('pointerDown', item('in the room'), { x: 410, y: 310 })
  expect(capture).not.toHaveBeenCalled()
  fireEvent.pointerLeave(item('in the room'))
  expect(capture).toHaveBeenCalledTimes(1)
  expect(inHand()).toBe(false)
  capture.mockRestore()
})

it('lays the spare cable down where it is dropped, coiled up as it was', async () => {
  setup()
  press(item('spare cable'), { x: 10, y: 100 }, { x: 500, y: 200 })
  pointer('pointerUp', item('spare cable'), { x: 500, y: 200 })
  await act(async () => undefined)
  expect(onPlace.mock.calls).toEqual([['s']])

  expect(onLayDown.mock.calls).toEqual([
    [
      's',
      COILED_CABLE.plugs.map(({ x, y }) => ({
        x: 500 - COILED_CABLE.width / 2 + x,
        y: 200 - COILED_CABLE.height / 2 + y,
      })),
    ],
  ])

  expect(latest().spots).toEqual({})
})

describe('a spare cable that is held by a plug', () => {
  it('is shown in the hand only over the bag, and is packed there', async () => {
    const { inHand } = setup()
    pointer('pointerMove', item('plug'), { x: 300, y: 200 })
    expect(inHand()).toBe(false)
    expect(latest().carried).toMatchObject({ fromBag: false, overBag: false })
    isOverBag = true
    pointer('pointerMove', item('plug'), { x: 10, y: 100 })
    expect(inHand()).toBe(true)
    pointer('pointerUp', item('plug'), { x: 10, y: 100 })
    expect(inHand()).toBe(true)
    await act(async () => undefined)
    expect(inHand()).toBe(false)
    expect([dropped.mock.calls, onPack.mock.calls]).toEqual([[[true]], [['s']]])
  })

  it('stays in the room otherwise', () => {
    setup()
    pointer('pointerMove', item('plug'), { x: 300, y: 200 })
    pointer('pointerUp', item('plug'), { x: 300, y: 200 })
    expect(latest().carried).toBeNull()
    expect([dropped.mock.calls, onPack.mock.calls]).toEqual([[[false]], []])
    pointer('pointerMove', item('plug'), { x: 300, y: 200 })
    fireEvent.pointerCancel(item('plug'))
    expect(latest().carried).toBeNull()
  })
})

it('leaves everything as it was when the drag is interrupted', () => {
  setup()
  press(item('in the room'), { x: 410, y: 310 }, { x: 600, y: 310 })
  fireEvent.pointerCancel(item('in the room'))
  pointer('pointerMove', item('in the room'), { x: 700, y: 310 })
  expect([latest().carried, latest().spots]).toEqual([null, {}])
})
