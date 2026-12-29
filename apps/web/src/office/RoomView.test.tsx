import type { LinkLight, VisibleDevice, VisibleState } from '@netfixr/engine'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hangBelow, placePlugs, type PlugSpots } from '../cabling/cabling.ts'
import { messages } from '../i18n/messages.ts'
import { pointer, sizeScene } from '../test-support/render-room.ts'
import { layoutRoom, type Point } from './layout.ts'
import { RoomView } from './RoomView.tsx'

const port = (deviceId: string, portId: string) => ({ deviceId, portId })

const device = (
  id: string,
  kind: VisibleDevice['kind'],
  ports: string[],
  led: LinkLight | null,
): VisibleDevice => ({
  id,
  kind,
  label: id.toUpperCase(),
  ports: ports.map((label) => ({ id: label, label, led, occupied: false })),
})

const rack: VisibleState = {
  rooms: [],
  currentRoomId: 'rack',
  devices: [
    device('panel', 'patchPanel', ['1'], null),
    device('sw', 'switch', ['1', '2', '3'], 'light'),
    device('rt', 'router', [], null),
  ],
  cables: [
    { id: 'c1', ends: [port('panel', '1'), null] },
    { id: 'c2', ends: [port('sw', '1'), port('sw', '2')] },
  ],
}

const office: VisibleState = {
  rooms: [],
  currentRoomId: 'office',
  devices: [device('pc', 'workstation', ['LAN'], 'off'), device('w1', 'wallSocket', ['W1'], null)],
  cables: [],
}

const setup = (view: VisibleState) => {
  const onCommands = vi.fn(() => Promise.resolve())
  const onUseDevice = vi.fn()

  const Room = ({ view }: { view: VisibleState }) => {
    const [spots, setSpots] = useState<Record<string, PlugSpots>>({})
    const onPlace = (id: string, placed: PlugSpots) => setSpots({ ...spots, [id]: placed })
    return <RoomView view={view} t={messages.en} {...{ spots, onPlace, onCommands, onUseDevice }} />
  }

  const result = render(<Room view={view} />)
  return {
    onCommands,
    onUseDevice,
    svg: sizeScene(result.container),
    rerender: (next: VisibleState) => result.rerender(<Room view={next} />),
  }
}

const plug = (cable: string, end: number) =>
  screen.getByRole('button', { name: new RegExp(`^Cable ${cable}, end ${end}`) })

const portButton = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^Port ${name}`) })

const layout = layoutRoom(rack.devices, false)

const portAt = (deviceId: string, portId: string): Point =>
  layout.ports.find(({ ref }) => ref.deviceId === deviceId && ref.portId === portId)!

const looseEnd = placePlugs(rack.cables[0]!, 0, layout)[1]
const nowhere = { x: 40, y: 40 }
const at = ({ x, y }: Point) => `translate(${x} ${y})`
const placeOf = (cable: string, end: number) => plug(cable, end).getAttribute('transform')

const withFirstCable = (...ends: VisibleState['cables'][number]['ends']): VisibleState => ({
  ...rack,
  cables: [{ id: 'c1', ends }, rack.cables[1]!],
})

const plugIn = (portId: string) => ({
  type: 'plugCable',
  cableId: 'c1',
  end: 1,
  port: port('sw', portId),
})

afterEach(cleanup)

const drag = (svg: SVGSVGElement, element: Element, from: Point, to: Point) => {
  pointer('pointerDown', element, from)
  pointer('pointerMove', svg, to)
  pointer('pointerUp', svg, to)
}

describe('a loose plug', () => {
  it('stays where it was dropped, and so does the other end', async () => {
    const { svg, rerender } = setup(rack)
    drag(svg, plug('c1', 1), portAt('panel', '1'), nowhere)
    // Even before the answer has arrived.
    expect(placeOf('c1', 1)).toBe(at(nowhere))
    await act(async () => rerender(withFirstCable(null, null)))
    expect([placeOf('c1', 1), placeOf('c1', 2)]).toEqual([at(nowhere), at(looseEnd)])
    drag(svg, plug('c1', 2), looseEnd, { x: 500, y: 450 })
    expect([placeOf('c1', 1), placeOf('c1', 2)]).toEqual([at(nowhere), at({ x: 500, y: 450 })])
  })

  it('cannot be left out of reach', () => {
    const { svg } = setup(rack)
    drag(svg, plug('c1', 2), looseEnd, { x: -300, y: 200 })
    expect(placeOf('c1', 2)).toBe(at({ x: 20, y: 200 }))
  })

  it('waits in the port where it was dropped until the answer arrives', async () => {
    const { svg, onCommands } = setup(rack)
    let answer = (): void => undefined
    onCommands.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const occupied = portAt('sw', '2')
    drag(svg, plug('c1', 2), looseEnd, occupied)
    expect(placeOf('c1', 2)).toBe(at(occupied))
    // Refused: it hangs below the port, instead of covering the plug that is in there.
    await act(async () => answer())
    expect(placeOf('c1', 2)).toBe(at(hangBelow(occupied)))
  })

  it('hangs below its port when it is pulled out with the button', () => {
    const { svg, rerender } = setup(rack)
    pointer('pointerDown', plug('c2', 2), portAt('sw', '2'))
    pointer('pointerUp', svg, portAt('sw', '2'))
    fireEvent.click(screen.getByRole('button', { name: 'Pull out' }))
    rerender({ ...rack, cables: [rack.cables[0]!, { id: 'c2', ends: [port('sw', '1'), null] }] })
    expect(placeOf('c2', 2)).toBe(at(hangBelow(portAt('sw', '2'))))
  })
})

describe('dragging a plug', () => {
  it('plugs a loose end into the port where it is dropped', () => {
    const { svg, onCommands } = setup(rack)
    drag(svg, plug('c1', 2), looseEnd, portAt('sw', '3'))
    expect(onCommands.mock.calls).toEqual([[[plugIn('3')]]])
  })

  it('pulls out a plug that is dropped away from ports', () => {
    const { svg, onCommands } = setup(rack)
    drag(svg, plug('c1', 1), portAt('panel', '1'), nowhere)
    expect(onCommands.mock.calls).toEqual([[[{ type: 'unplugCable', cableId: 'c1', end: 0 }]]])
  })

  it('does nothing when a loose end stays loose', () => {
    const { svg, onCommands } = setup(rack)
    drag(svg, plug('c1', 2), looseEnd, nowhere)
    expect(onCommands).not.toHaveBeenCalled()
  })

  it('follows the pointer, but only after a real movement', () => {
    const { svg } = setup(rack)
    const element = plug('c1', 2)
    const resting = element.getAttribute('transform')
    pointer('pointerDown', element, looseEnd)
    pointer('pointerMove', svg, { x: looseEnd.x + 2, y: looseEnd.y })
    expect(element.getAttribute('transform')).toBe(resting)
    pointer('pointerMove', svg, { x: 400, y: 300 })
    expect(element.getAttribute('transform')).toBe('translate(400 300)')
  })

  it('shows the whole connector as soon as the plug has left its port', () => {
    const { svg } = setup(rack)
    const contacts = () => plug('c1', 1).querySelectorAll('.contact').length
    expect(contacts()).toBe(0)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    expect(contacts()).toBe(8)
  })

  it('is abandoned when the system takes the pointer away', () => {
    const { svg, onCommands } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    fireEvent.pointerCancel(svg)
    pointer('pointerUp', svg, nowhere)
    expect(onCommands).not.toHaveBeenCalled()
  })

  it('does not start on anything but a plug', () => {
    const { svg, onCommands } = setup(rack)
    drag(svg, svg, portAt('panel', '1'), portAt('sw', '3'))
    expect(onCommands).not.toHaveBeenCalled()
  })

  it('does nothing if the cable has disappeared meanwhile', () => {
    const { svg, onCommands, rerender } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    rerender({ ...rack, cables: [] })
    pointer('pointerUp', svg, nowhere)
    expect(onCommands).not.toHaveBeenCalled()
  })
})

describe('selecting a plug', () => {
  const click = (svg: SVGSVGElement, element: Element, point: Point) => {
    pointer('pointerDown', element, point)
    pointer('pointerUp', svg, point)
  }

  it('plugs into the port clicked next', () => {
    const { svg, onCommands } = setup(rack)
    click(svg, plug('c1', 2), looseEnd)
    expect(plug('c1', 2).getAttribute('aria-pressed')).toBe('true')
    expect(svg.querySelectorAll('.port.target')).toHaveLength(4)
    click(svg, portButton('3 of SW'), portAt('sw', '3'))
    expect(onCommands.mock.calls).toEqual([[[plugIn('3')]]])
    expect(plug('c1', 2).getAttribute('aria-pressed')).toBe('false')
  })

  it('stays when something other than a port is clicked', () => {
    const { svg, onCommands } = setup(rack)
    click(svg, plug('c1', 2), looseEnd)
    click(svg, svg, nowhere)
    expect(onCommands).not.toHaveBeenCalled()
    expect(plug('c1', 2).getAttribute('aria-pressed')).toBe('true')
  })

  it('is undone by a second click', () => {
    const { svg } = setup(rack)
    click(svg, plug('c1', 2), looseEnd)
    click(svg, plug('c1', 2), looseEnd)
    expect(plug('c1', 2).getAttribute('aria-pressed')).toBe('false')
  })

  it('is undone by the cancel button', () => {
    const { svg } = setup(rack)
    click(svg, plug('c1', 2), looseEnd)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Selected: c1')).toBeNull()
  })

  it('offers to pull out only a plugged end', () => {
    const { svg, onCommands } = setup(rack)
    click(svg, plug('c1', 2), looseEnd)
    expect(screen.queryByRole('button', { name: 'Pull out' })).toBeNull()
    click(svg, plug('c1', 1), portAt('panel', '1'))
    fireEvent.click(screen.getByRole('button', { name: 'Pull out' }))
    expect(onCommands.mock.calls).toEqual([[[{ type: 'unplugCable', cableId: 'c1', end: 0 }]]])
  })
})

describe('keyboard', () => {
  it('selects with Enter or Space and plugs in with Enter', () => {
    const { onCommands } = setup(rack)
    fireEvent.keyDown(plug('c1', 1), { key: ' ' })
    expect(plug('c1', 1).getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(plug('c1', 2), { key: 'Enter' })
    fireEvent.keyDown(portButton('3 of SW'), { key: 'Enter' })
    expect(onCommands.mock.calls).toEqual([[[plugIn('3')]]])
  })

  it('ignores other keys and ports without a selected plug', () => {
    const { onCommands } = setup(rack)
    fireEvent.keyDown(plug('c1', 1), { key: 'a' })
    fireEvent.keyDown(portButton('3 of SW'), { key: 'Enter' })
    expect(plug('c1', 1).getAttribute('aria-pressed')).toBe('false')
    expect(onCommands).not.toHaveBeenCalled()
  })
})

describe('devices', () => {
  it('opens a computer by click or Enter only', () => {
    const { onUseDevice } = setup(office)
    const computer = screen.getByRole('button', { name: 'Use PC' })
    computer.getBoundingClientRect = () => new DOMRect(100, 50, 40, 20)
    fireEvent.click(computer)
    fireEvent.keyDown(computer, { key: 'Enter' })
    fireEvent.keyDown(computer, { key: 'a' })

    expect(onUseDevice.mock.calls).toEqual([
      ['pc', { x: 120, y: 60 }],
      ['pc', { x: 120, y: 60 }],
    ])
  })

  it('draws a rack only where there is one', () => {
    expect(setup(office).svg.querySelector('.rack')).toBeNull()
    cleanup()
    expect(setup(rack).svg.querySelector('.rack')).not.toBeNull()
  })

  it('are screwed into the holes of the rack rails', () => {
    const { svg } = setup(rack)

    const centre = (element: Element, x: string, y: string, half: number) =>
      [x, y].map((name) => (Number(element.getAttribute(name)) + half).toFixed(1)).join('/')

    const holes = new Set(
      [...svg.querySelectorAll('.rail-hole')].map((hole) => centre(hole, 'x', 'y', 5)),
    )

    const screws = [...svg.querySelectorAll('.screw circle')].map((screw) =>
      centre(screw, 'cx', 'cy', 0),
    )

    // Patch panel and switch only: the router is not made for a rack.
    expect(screws).toHaveLength(2 * 4)

    for (const screw of screws) {
      expect(holes).toContain(screw)
    }
  })

  it('do not say what they are', () => {
    const text = setup(rack).svg.textContent

    for (const word of ['Patch', 'Switch', 'Router']) {
      expect(text).not.toContain(word)
    }
  })

  it('shows link lights only on ports that have one', () => {
    const { svg } = setup(rack)
    // Three switch ports; the port of the patch panel has none.
    expect(svg.querySelectorAll('.led.light')).toHaveLength(3)
    expect(svg.querySelectorAll('.led')).toHaveLength(3)
  })
})
