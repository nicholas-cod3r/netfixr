import { idleScenario, tickets } from '@netfixr/content'
import { createInitialState, observe, type VisibleState } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { measureCovered, portBox, sample } from '../cabling/cable-path.ts'
import { messages } from '../i18n/messages.ts'
import { layoutRoom, type Point, type RackSide } from './layout.ts'
import { lookOf } from './room-look.ts'
import { RoomView } from './RoomView.tsx'

/** Every room with and without a ticket, as the player finds them. */
const rooms = [idleScenario, ...tickets.map(({ scenario }) => scenario)].flatMap((scenario) =>
  scenario.rooms.map(({ id }): [string, string, VisibleState] => [
    scenario.id,
    id,
    observe(createInitialState({ ...scenario, startRoomId: id })),
  ]),
)

const show = (view: VisibleState): Element =>
  render(
    <RoomView
      view={view}
      t={messages.en}
      spots={{}}
      carry={{
        spots: {},
        wasDragged: () => false,
        handlersFor: vi.fn(),
        cable: { hold: vi.fn(), drop: vi.fn(), letGo: vi.fn() },
      }}
      refusedPort={null}
      renderScreen={() => null}
      phaseOf={() => undefined}
      isPrinting={() => false}
      onPlace={vi.fn()}
      onCommands={vi.fn()}
      onPressPower={vi.fn()}
      onUseDevice={vi.fn()}
    />,
  ).container

const pointsOf = (cord: Element): Point[] => {
  const numbers = cord
    .getAttribute('d')!
    .match(/-?[\d.]+/g)!
    .map(Number)

  const points = numbers.flatMap((x, index) => (index % 2 ? [] : [{ x, y: numbers[index + 1]! }]))
  return sample(points)
}

/** How much of the ports, with their lights and plugs, is covered by each cable. */
const coveredIn = (container: Element, view: VisibleState, side: RackSide): number[] => {
  const boxes = layoutRoom(view.devices, lookOf(view.currentRoomId).desk, side).ports.map(
    ({ x, y, port, scale }) => portBox({ x, y }, port.connector, scale),
  )

  return [...container.querySelectorAll('.cord')].map((cord) =>
    measureCovered(pointsOf(cord), boxes, cord.closest('.cable-power') ? 9 : 6),
  )
}

afterEach(cleanup)

describe.each(rooms)('in the ticket %s, in the room %s', (_ticket, _room, view) => {
  it('no cable hangs in front of a port', () => {
    const container = show(view)
    expect(coveredIn(container, view, 'front').filter((length) => length > 0)).toEqual([])
    const turn = screen.queryByRole('button', { name: messages.en.showRear })

    if (turn) {
      fireEvent.click(turn)
      expect(coveredIn(container, view, 'rear').filter((length) => length > 0)).toEqual([])
    }
  })

  it('no cable runs between a port and the plug in it', () => {
    const drawn = [...show(view).querySelectorAll('.cord, .plug')]
    const firstCord = drawn.findIndex((item) => item.classList.contains('cord'))
    const isPluggedIn = (item: Element) => item.matches('.plug:not([aria-label$="loose"])')
    expect(drawn.slice(firstCord).filter(isPluggedIn)).toEqual([])
  })
})
