import type {
  Connector,
  LinkLight,
  NetworkInfo,
  OperatingSystem,
  PortRef,
  VisibleDevice,
  VisibleState,
} from '@netfixr/engine'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hangBelow, placePlugs, type PlugSpots } from '../cabling/cabling.ts'
import type { PowerPhase } from '../desktop/use-power.ts'
import { messages } from '../i18n/messages.ts'
import { pointer, sizeScene } from '../test-support/render-room.ts'
import type { Carry } from '../tools/use-carry.ts'
import { FLOOR_Y, layoutRoom, type Point } from './layout.ts'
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
  powerLight: 'on',
  powerButton: false,
  rocker: null,
  ports: ports.map((label) => ({ id: label, label, connector: 'rj45', led, occupied: false })),
})

const powered = (
  id: string,
  kind: VisibleDevice['kind'],
  change: Partial<VisibleDevice>,
  ...connectors: Connector[]
): VisibleDevice => ({
  ...device(id, kind, [], null),
  ports: connectors.map((connector, index) => ({
    id: String(index + 1),
    label: String(index + 1),
    connector,
    led: null,
    occupied: false,
  })),
  ...change,
})

const rack: VisibleState = {
  rooms: [],
  currentRoomId: 'rack',
  tools: [],
  waiting: [],
  devices: [
    device('panel', 'patchPanel', ['1'], null),
    device('sw', 'switch', ['1', '2', '3'], 'light'),
    device('rt', 'router', [], null),
  ],
  cables: [
    { id: 'c1', kind: 'patch', ends: [port('panel', '1'), null] },
    { id: 'c2', kind: 'patch', ends: [port('sw', '1'), port('sw', '2')] },
  ],
}

const office: VisibleState = {
  rooms: [],
  currentRoomId: 'office',
  tools: [],
  waiting: [],
  devices: [device('pc', 'workstation', ['LAN'], 'off'), device('w1', 'wallSocket', ['W1'], null)],
  cables: [],
}

const setup = (
  view: VisibleState,
  phase?: PowerPhase,
  wasDragged = false,
  toolSpots: Record<string, Point> = {},
  refusedPort: PortRef | null = null,
) => {
  const onCommands = vi.fn(() => Promise.resolve())
  const onUseDevice = vi.fn()
  const onPressPower = vi.fn<(device: VisibleDevice) => void>()
  const down = vi.fn<(toolId: string, spot: Point | null) => void>()

  /** `drop` tells whether the cable was dropped into the bag. */
  const cable = {
    hold: vi.fn<Carry['cable']['hold']>(),
    drop: vi.fn<Carry['cable']['drop']>(() => false),
    letGo: vi.fn(),
  }

  const carry: ComponentProps<typeof RoomView>['carry'] = {
    spots: { remote: { x: 300, y: 200 }, ...toolSpots },
    handlersFor: (tool, spot) => ({
      onPointerDown: () => down(tool.id, spot),
      onPointerMove: vi.fn(),
      onPointerLeave: vi.fn(),
      onPointerUp: vi.fn(),
      onPointerCancel: vi.fn(),
    }),
    wasDragged: () => wasDragged,
    cable,
  }

  const Room = ({ view }: { view: VisibleState }) => {
    const [spots, setSpots] = useState<Record<string, PlugSpots>>({})
    const onPlace = (id: string, placed: PlugSpots) => setSpots({ ...spots, [id]: placed })
    return (
      <RoomView
        view={view}
        t={messages.en}
        renderScreen={({ label, powerLight }) => (powerLight === 'on' ? <b>{label}</b> : null)}
        {...{ spots, carry, onPlace, onCommands, onPressPower, onUseDevice, refusedPort }}
        phaseOf={() => phase}
        isPrinting={() => false}
      />
    )
  }

  const result = render(<Room view={view} />)
  return {
    onCommands,
    onUseDevice,
    pressed: () => onPressPower.mock.calls.map(([device]) => device.id),
    down,
    cable,
    svg: sizeScene(result.container),
    rerender: (next: VisibleState) => result.rerender(<Room view={next} />),
  }
}

/** The first two network cables of a room are blue and yellow. */
const plug = (cable: 'c1' | 'c2', end: number) =>
  screen.getByRole('button', {
    name: new RegExp(`^${cable === 'c1' ? 'Blue' : 'Yellow'} cable, end ${end}`),
  })

const portButton = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^Port ${name}`) })

const layout = layoutRoom(rack.devices, 'left')

const portAt = (deviceId: string, portId: string): Point =>
  layout.ports.find(({ ref }) => ref.deviceId === deviceId && ref.portId === portId)!

const looseEnd = placePlugs(rack.cables[0]!, 0, layout)[1]
const nowhere = { x: 40, y: 40 }
const at = ({ x, y }: Point) => `translate(${x} ${y}) scale(1)`
const placeOf = (cable: 'c1' | 'c2', end: number) => plug(cable, end).getAttribute('transform')

const withFirstCable = (...ends: VisibleState['cables'][number]['ends']): VisibleState => ({
  ...rack,
  cables: [{ id: 'c1', kind: 'patch', ends }, rack.cables[1]!],
})

const pullOut = { type: 'unplugCable', cableId: 'c1', end: 0 }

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

    rerender({
      ...rack,
      cables: [rack.cables[0]!, { id: 'c2', kind: 'patch', ends: [port('sw', '1'), null] }],
    })

    expect(placeOf('c2', 2)).toBe(at(hangBelow(portAt('sw', '2'))))
  })
})

describe('dragging a plug', () => {
  it('plugs a loose end into the port where it is dropped', () => {
    const { svg, onCommands } = setup(rack)
    drag(svg, plug('c1', 2), looseEnd, portAt('sw', '3'))
    expect(onCommands.mock.calls).toEqual([[[plugIn('3')]]])
  })

  it('pulls out a plug as soon as it leaves its port, and only once', () => {
    const { svg, onCommands } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    expect(onCommands).not.toHaveBeenCalled()
    pointer('pointerMove', svg, { x: 300, y: 300 })
    expect(onCommands.mock.calls).toEqual([[[pullOut]]])
    pointer('pointerMove', svg, nowhere)
    pointer('pointerUp', svg, nowhere)
    expect(onCommands).toHaveBeenCalledTimes(1)
  })

  it('plugs it in again when it returns to its port', () => {
    const { svg, onCommands } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    pointer('pointerUp', svg, portAt('panel', '1'))
    const back = { type: 'plugCable', cableId: 'c1', end: 0, port: port('panel', '1') }
    expect(onCommands.mock.calls).toEqual([[[pullOut]], [[back]]])
  })

  it('returns to its port if it could not be pulled out', async () => {
    const { svg } = setup(rack)
    drag(svg, plug('c1', 1), portAt('panel', '1'), nowhere)
    await act(async () => undefined)
    expect(placeOf('c1', 1)).toBe(at(portAt('panel', '1')))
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
    expect(element.getAttribute('transform')).toBe('translate(400 300) scale(1)')
  })

  it('highlights the ports for it until it is dropped', () => {
    const { svg } = setup(rack)
    const targets = () => svg.querySelectorAll('.port.target').length
    pointer('pointerDown', plug('c1', 2), looseEnd)
    // That may still become a click.
    expect(targets()).toBe(0)
    pointer('pointerMove', svg, nowhere)
    expect(targets()).toBe(4)
    pointer('pointerUp', svg, nowhere)
    expect(targets()).toBe(0)
  })

  it('highlights a port less while another plug is in it', () => {
    const occupied = ['panel 1', 'sw 1', 'sw 2']

    const { svg } = setup({
      ...rack,
      devices: rack.devices.map((item) => ({
        ...item,
        ports: item.ports.map((each) => ({
          ...each,
          occupied: occupied.includes(`${item.id} ${each.id}`),
        })),
      })),
    })

    const isTaken = (name: string) => portButton(name).matches('.target.taken')
    const taken = () => ['1 of PANEL', '1 of SW', '2 of SW', '3 of SW'].map(isTaken)
    fireEvent.keyDown(plug('c1', 1), { key: 'Enter' })
    expect(taken()).toEqual([true, true, true, false])
    // The view does not show yet that the plug has left its port.
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    expect(taken()).toEqual([false, true, true, false])
    expect(svg.querySelectorAll('.port.target')).toHaveLength(4)
  })

  it('shows the whole connector as soon as the plug has left its port', () => {
    const { svg } = setup(rack)
    const contacts = () => plug('c1', 1).querySelectorAll('.contact').length
    expect(contacts()).toBe(0)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    expect(contacts()).toBe(8)
  })

  it('leaves the plug where it is when the system takes the pointer away', async () => {
    const { svg, rerender, onCommands } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    pointer('pointerMove', svg, nowhere)
    fireEvent.pointerCancel(svg)
    pointer('pointerUp', svg, nowhere)
    expect(onCommands).toHaveBeenCalledTimes(1)
    await act(async () => rerender(withFirstCable(null, null)))
    expect(placeOf('c1', 1)).toBe(at(nowhere))
  })

  it('does not begin when the pointer is taken away at once', () => {
    const { svg, onCommands } = setup(rack)
    pointer('pointerDown', plug('c1', 1), portAt('panel', '1'))
    fireEvent.pointerCancel(svg)
    pointer('pointerMove', svg, nowhere)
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
    rerender({ ...rack, cables: [] })
    pointer('pointerMove', svg, nowhere)
    pointer('pointerUp', svg, nowhere)
    expect(onCommands).not.toHaveBeenCalled()
  })
})

describe('a port that has refused a plug', () => {
  const crossOf = (deviceId: string) => {
    const { svg } = setup(rack, undefined, false, {}, port(deviceId, '2'))
    return svg.querySelector('.refusal')?.parentElement!.getAttribute('transform')
  }

  it('is marked', () => {
    const { x, y } = portAt('sw', '2')
    expect(crossOf('sw')).toBe(`translate(${x} ${y})`)
  })

  it('is not marked while it is out of sight', () => expect(crossOf('elsewhere')).toBeUndefined())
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
    expect(screen.queryByText('Selected: blue cable')).toBeNull()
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

const wired: VisibleState = {
  rooms: [],
  currentRoomId: 'office',
  tools: [],
  waiting: [],
  devices: [
    powered('pc', 'workstation', { powerButton: true, powerLight: 'off' }, 'rj45', 'inlet'),
    powered('e1', 'powerOutlet', { powerLight: null }, 'schuko', 'schuko'),
  ],
  cables: [{ id: 'p', kind: 'power', ends: [null, port('pc', '2')] }],
}

const wiredRack: VisibleState = {
  rooms: [],
  currentRoomId: 'rack',
  tools: [],
  waiting: [],
  devices: [
    ...rack.devices,
    powered('ups', 'ups', { powerButton: true }, 'inlet', 'c13'),
    powered('e3', 'powerOutlet', { powerLight: null }, 'schuko'),
    powered('ps', 'powerStrip', { rocker: 'on' }, 'captive', 'schuko'),
  ],
  cables: [
    ...rack.cables,
    { id: 'p', kind: 'power', ends: [port('e3', '1'), port('ups', '1')] },
    { id: 'j', kind: 'cord', ends: [port('ups', '2'), port('ps', '1')] },
  ],
}

const names = (pattern: RegExp) =>
  screen.queryAllByRole('button', { name: pattern }).map((item) => item.getAttribute('aria-label'))

describe('power', () => {
  it('presses a power button by click or keyboard', () => {
    const { pressed } = setup(wired)
    const button = screen.getByRole('button', { name: 'Power button of PC, light off' })
    fireEvent.click(button)
    fireEvent.keyDown(button, { key: ' ' })
    expect(pressed()).toEqual(['pc', 'pc'])
  })

  it('shows a dark screen on a computer that is off', () => {
    const { svg, rerender } = setup(wired)
    const dark = () => svg.querySelectorAll('.glass.dark').length
    const picture = () => document.querySelector('.monitor-pictures')?.textContent
    expect([dark(), picture()]).toEqual([1, ''])
    const [pc, ...others] = wired.devices
    rerender({ ...wired, devices: [{ ...pc!, powerLight: 'on' }, ...others] })
    expect([dark(), picture()]).toEqual([0, 'PC'])
  })

  it('shows both plugs whole while they are loose', () => {
    const { svg, rerender } = setup(wired)

    const pins = () => svg.querySelectorAll('.power-plug-pins').length
    const devicePlug = () => screen.getByRole('button', { name: /device plug/ })
    const isSeenFromBehind = () => devicePlug().querySelector('.power-plug-grip') !== null
    expect([pins(), isSeenFromBehind()]).toEqual([1, true])
    rerender({ ...wired, cables: [{ id: 'p', kind: 'power', ends: [port('e1', '1'), null] }] })
    expect([pins(), isSeenFromBehind()]).toEqual([0, false])
  })

  it('offers only the ports that the selected plug fits into', () => {
    const { svg, onCommands } = setup(wired)

    fireEvent.keyDown(screen.getByRole('button', { name: 'Power cable 1, wall plug: loose' }), {
      key: 'Enter',
    })

    expect(svg.querySelectorAll('.port.target')).toHaveLength(2)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Outlet 2 of E1' }), { key: 'Enter' })

    expect(onCommands.mock.calls).toEqual([
      [[{ type: 'plugCable', cableId: 'p', end: 0, port: port('e1', '2') }]],
    ])
  })

  it('highlights the ports for the plug in the hand, even while another one is selected', () => {
    const { svg } = setup(wired)
    const plugNamed = (name: RegExp) => screen.getByRole('button', { name })

    const targets = () =>
      [...svg.querySelectorAll('.port.target')].map((item) => item.getAttribute('aria-label'))

    fireEvent.keyDown(plugNamed(/wall plug/), { key: 'Enter' })
    expect(targets()).toEqual(['Outlet 1 of E1', 'Outlet 2 of E1'])
    pointer('pointerDown', plugNamed(/device plug/), { x: 600, y: 400 })
    pointer('pointerMove', svg, nowhere)
    expect(targets()).toEqual(['Power inlet of PC'])
  })
})

describe('the rear of the rack', () => {
  const turn = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  it('is reached by turning the rack, and has the power cables', () => {
    setup(wiredRack)
    expect(names(/cable/)).toHaveLength(4)
    expect(names(/Power cable|Power strip cable|inlet|Outlet/)).toEqual([])
    turn('Rear of the rack')

    expect(names(/cable|inlet|Outlet/)).toEqual([
      'Power inlet of UPS',
      'Outlet 2 of UPS',
      'Outlet 1 of E3',
      'Outlet 2 of PS',
      'Power cable 1, wall plug: Outlet 1 of E3',
      'Power cable 1, device plug: Power inlet of UPS',
      'Power strip cable 1, UPS plug: Outlet 2 of UPS',
    ])

    turn('Front of the rack')
    expect(names(/cable/)).toHaveLength(4)
  })

  it('still shows the tools, and their cables until these go behind the rack', () => {
    const { svg } = setup({
      ...wiredRack,
      tools: [{ id: 'nb', kind: 'laptop', label: 'NB', roomId: 'rack' }],
      devices: [...wiredRack.devices, device('nb', 'laptop', ['LAN'], 'off')],
      cables: [
        ...wiredRack.cables,
        { id: 'n', kind: 'patch', ends: [port('nb', 'LAN'), port('sw', '3')] },
        { id: 's', kind: 'patch', spare: true, ends: [null, null] },
      ],
    })

    const plugs = () => names(/^((?!Power).)*cable.*(NB|sw 3|Spare|loose)/i)
    const cut = () => svg.querySelectorAll('.cord[clip-path]').length
    const spare = ['Spare UTP cable, end 1: loose', 'Spare UTP cable, end 2: loose']
    const before = plugs()
    expect(before).toEqual(expect.arrayContaining(spare))
    expect(cut()).toBe(0)
    turn('Rear of the rack')
    expect(names(/^Use NB/)).toHaveLength(1)
    expect(before).toEqual(expect.arrayContaining(plugs()))
    expect(plugs()).toHaveLength(3)
    expect(cut()).toBe(1)
  })

  it('leaves a plug where it is dropped, though its cable goes behind the rack', () => {
    const connected = (end: VisibleState['cables'][number]['ends'][1]): VisibleState => ({
      ...rack,
      tools: [{ id: 'nb', kind: 'laptop', label: 'NB', roomId: 'rack' }],
      devices: [...rack.devices, device('nb', 'laptop', ['LAN'], 'off')],
      cables: [{ id: 'c1', kind: 'patch', ends: [end, port('sw', '3')] }],
    })

    const { svg, rerender } = setup(connected(port('nb', 'LAN')))
    turn('Rear of the rack')
    const outside = { x: 900, y: 100 }
    pointer('pointerDown', plug('c1', 1), { x: 815, y: 400 })
    pointer('pointerMove', svg, { x: 500, y: 200 })
    rerender(connected(null))
    expect(placeOf('c1', 1)).toBe(at({ x: 500, y: 200 }))
    pointer('pointerMove', svg, outside)
    pointer('pointerUp', svg, outside)
    expect(placeOf('c1', 1)).toBe(at(outside))
    expect(names(/cable 1|Blue cable/)).toHaveLength(1)
  })

  it('opens the page of the router by a click, but only during development', () => {
    const { svg, onUseDevice } = setup(rack)

    const click = (selector: string) =>
      pointer('pointerUp', svg.querySelector(selector)!, { x: 700, y: 100 })

    click('.rack-device.switch .body')
    expect(onUseDevice).not.toHaveBeenCalled()
    click('.rack-device.router .body')
    expect(onUseDevice).toHaveBeenCalledExactlyOnceWith('rt', expect.anything())
    vi.stubEnv('DEV', false)
    click('.rack-device.router .body')
    vi.unstubAllEnvs()
    // Nor while a port is being chosen for a plug.
    fireEvent.keyDown(plug('c1', 1), { key: 'Enter' })
    click('.rack-device.router .body')
    expect(onUseDevice).toHaveBeenCalledOnce()
  })

  it('has the sticker of the router', () => {
    const sticker = '192.168.1.1'

    setup({
      ...rack,
      devices: rack.devices.map((item) => (item.id === 'rt' ? { ...item, sticker } : item)),
    })

    expect(screen.queryByText(sticker)).toBeNull()
    turn('Rear of the rack')
    expect(screen.getByText(sticker)).toBeTruthy()
  })

  it('has no power buttons', () => {
    setup(wiredRack)
    expect(names(/^Power button/)).toEqual(['Power button of UPS, light on'])
    turn('Rear of the rack')
    expect(names(/^Power button/)).toEqual([])
  })

  it('shows the UPS plug whole while it is loose', () => {
    const { svg, rerender } = setup(wiredRack)
    turn('Rear of the rack')
    expect(svg.querySelectorAll('.power-plug-pins')).toHaveLength(0)
    const loose = { id: 'j', kind: 'cord' as const, ends: [null, port('ps', '1')] as const }
    rerender({ ...wiredRack, cables: [...wiredRack.cables.slice(0, -1), loose] })
    expect(svg.querySelectorAll('.power-plug-pins')).toHaveLength(1)
  })

  it('has a power strip with a built-in cable and a red switch', () => {
    const { svg, rerender, pressed } = setup(wiredRack)
    turn('Rear of the rack')
    expect(screen.getByRole('img', { name: 'Built-in cable of PS' })).toBeTruthy()
    const rocker = () => screen.getByRole('switch', { name: /^Switch of PS/ })
    const look = () => [rocker().getAttribute('aria-checked'), svg.querySelectorAll('.lit').length]

    const isPressed = () =>
      [...svg.querySelectorAll('.rocker-half')].map((half) => half.classList.contains('pressed'))

    expect(look()).toEqual(['true', 1])
    expect(isPressed()).toEqual([true, false])
    fireEvent.click(rocker())
    expect(pressed()).toEqual(['ps'])

    const withStrip = (change: Partial<VisibleDevice>): VisibleState => ({
      ...wiredRack,
      devices: wiredRack.devices.map((item) => (item.id === 'ps' ? { ...item, ...change } : item)),
    })

    // Turned on, but without electricity.
    rerender(withStrip({ powerLight: 'off' }))
    expect(look()).toEqual(['true', 0])
    rerender(withStrip({ powerLight: 'off', rocker: 'off' }))
    expect(look()).toEqual(['false', 0])
    expect(isPressed()).toEqual([false, true])
  })

  it('drops the selection when the rack is turned', () => {
    setup(wiredRack)
    fireEvent.keyDown(plug('c1', 2), { key: 'Enter' })
    turn('Rear of the rack')
    expect(screen.queryByText(/^Selected/)).toBeNull()
  })

  it('does not exist without a rack', () => {
    setup(office)
    expect(screen.queryByRole('button', { name: /of the rack/ })).toBeNull()
  })

  it('shows an empty charge gauge on a UPS that is off', () => {
    const bars = (view: VisibleState) => setup(view).svg.querySelectorAll('.gauge-bar').length
    expect(bars(wiredRack)).toBe(4)
    cleanup()
    const devices = wiredRack.devices.map((item) => ({ ...item, powerLight: 'off' as const }))
    expect(bars({ ...wiredRack, devices })).toBe(0)
  })
})

describe('the spare cable', () => {
  const withSpare = (end: PortRef | null = null): VisibleState => ({
    ...rack,
    tools: [{ id: 'spare', kind: 'patchCable', label: null, roomId: 'rack' }],
    cables: [{ id: 'spare', kind: 'patch', spare: true, ends: [null, end] }, ...rack.cables],
  })

  const sparePlug = (end: number) =>
    screen.getByRole('button', { name: new RegExp(`^Spare UTP cable, end ${end}`) })

  const from = { x: 120, y: FLOOR_Y + 50 }

  it('has its own name and colour, and leaves those of the others alone', () => {
    const { svg } = setup(withSpare())
    expect(sparePlug(1).closest('.cable-spare')).not.toBeNull()
    expect(plug('c1', 1).closest('.cable-0')).not.toBeNull()
    fireEvent.keyDown(sparePlug(1), { key: 'Enter' })
    expect(screen.getByText('Selected: Spare UTP cable')).toBeTruthy()
    expect(svg.querySelectorAll('.port.target')).toHaveLength(4)
  })

  it('is plugged in like any other cable', () => {
    const { svg, cable, onCommands } = setup(withSpare())
    pointer('pointerDown', sparePlug(1), from)
    pointer('pointerMove', svg, { x: from.x + 2, y: from.y })
    // That may still become a click.
    expect(cable.hold).not.toHaveBeenCalled()
    pointer('pointerMove', svg, nowhere)
    pointer('pointerMove', svg, portAt('sw', '3'))
    expect(cable.hold.mock.calls.map(([tool]) => tool.id)).toEqual(['spare', 'spare'])
    pointer('pointerUp', svg, portAt('sw', '3'))

    expect(onCommands.mock.calls).toEqual([
      [[{ type: 'plugCable', cableId: 'spare', end: 0, port: port('sw', '3') }]],
    ])
  })

  it('goes back to where it was when the bag cannot take it', () => {
    const { svg, cable, onCommands } = setup(withSpare(port('sw', '3')))
    cable.drop.mockReturnValue(true)
    const start = portAt('sw', '3')
    drag(svg, sparePlug(2), start, nowhere)
    expect(onCommands.mock.calls).toEqual([[[{ type: 'unplugCable', cableId: 'spare', end: 1 }]]])
    expect(sparePlug(2).getAttribute('transform')).toBe(at(hangBelow(start)))
  })

  it('is let go of when the system takes the pointer away', () => {
    const { svg, cable } = setup(withSpare())
    pointer('pointerDown', sparePlug(1), from)
    pointer('pointerMove', svg, nowhere)
    fireEvent.pointerCancel(svg)
    expect(cable.letGo).toHaveBeenCalledTimes(1)
    expect(cable.drop).not.toHaveBeenCalled()
  })

  it('is the only one that can be put into the bag', () => {
    const { svg, cable } = setup(withSpare())
    drag(svg, plug('c1', 2), looseEnd, nowhere)
    expect([cable.hold, cable.drop].map((item) => item.mock.calls.length)).toEqual([0, 0])
  })
})

describe('laptop', () => {
  const network: NetworkInfo = {
    mac: '',
    automatic: true,
    ip: '',
    mask: '',
    gateway: '',
    dns: [],
    status: 'disconnected',
  }

  const withLaptop = (system: OperatingSystem | null): VisibleState => ({
    ...office,
    tools: [{ id: 'nb', kind: 'laptop', label: 'NB', roomId: 'office' }],
    devices: [
      ...office.devices,
      {
        ...device('nb', 'laptop', ['LAN'], 'off'),
        powerButton: true,
        ...(system && {
          desktop: { system, terminal: { entries: [], prompt: '' }, network, starts: 1 },
        }),
      },
    ],
  })

  const screenButton = () => screen.getByRole('button', { name: 'Use NB' })
  const powerButton = () => screen.getByRole('button', { name: /^Power button of NB/ })

  it('shows its picture through a hole in all that is behind it, but not while it is off', () => {
    const { svg, rerender } = setup(withLaptop('windows'))
    const pictures = () => [...document.querySelectorAll('.monitor-pictures > div')]

    expect(pictures().map(({ textContent }) => textContent)).toEqual(['PC', 'NB'])

    expect(svg.querySelector('#behind-laptops path')!.getAttribute('d')!.match(/M/g)).toHaveLength(
      2,
    )

    expect(svg.querySelector('[clip-path] .laptop')).toBeNull()
    expect(svg.querySelector('[clip-path] .workstation')).not.toBeNull()
    expect(screenButton().querySelector('.glass.dark')).toBeNull()
    const off = withLaptop(null)
    rerender({ ...off, devices: off.devices.map((item) => ({ ...item, powerLight: 'off' })) })
    expect(screenButton().querySelector('.glass.dark')).not.toBeNull()
  })

  it('hides the beginning of a cable whose port it stands in front of', () => {
    const view = withLaptop('windows')
    const wall = layoutRoom(view.devices, 'left').ports.find(({ ref }) => ref.deviceId === 'w1')!

    const cordsAt = (spot: Point) => {
      const { svg } = setup(
        {
          ...view,
          cables: [{ id: 'c', kind: 'patch', ends: [port('w1', 'W1'), port('pc', 'LAN')] }],
        },
        undefined,
        false,
        { nb: spot },
      )

      const cords = [...svg.querySelectorAll('.cord')].map((cord) => [
        cord.closest('[clip-path]') !== null,
        cord.getAttribute('d')!.includes('L'),
      ])

      cleanup()
      return cords
    }

    expect(cordsAt({ x: 700, y: 0 })).toEqual([[false, false]])

    // All of it is drawn behind the laptop, and in front of it only what has come out.
    expect(cordsAt({ x: wall.x - 80, y: wall.y - 60 })).toEqual([
      [true, false],
      [false, true],
    ])
  })

  it('has a smaller port, and so is the plug in it', () => {
    const view = withLaptop('windows')

    const { svg } = setup({
      ...view,
      cables: [{ id: 'c', kind: 'patch', ends: [port('nb', 'LAN'), null] }],
    })

    const drawn = [svg.querySelector('.port.laptop')!, ...svg.querySelectorAll('.plug')]
    const scales = drawn.map((item) => item.getAttribute('transform')!.split(' ').at(-1))
    expect(scales).toEqual(['scale(0.42)', 'scale(0.42)', 'scale(1)'])
  })

  it('can be used, turned on and taken hold of', () => {
    const { onUseDevice, pressed, down } = setup(withLaptop('windows'))
    fireEvent.click(screenButton())
    fireEvent.keyDown(screenButton(), { key: 'Enter' })
    fireEvent.keyDown(screenButton(), { key: 'a' })
    expect(onUseDevice.mock.calls.map(([id]) => id as string)).toEqual(['nb', 'nb'])
    fireEvent.click(powerButton())
    expect(pressed()).toEqual(['nb'])
    fireEvent.pointerDown(screenButton())
    expect(down.mock.calls.map(([id]) => id)).toEqual(['nb'])
  })

  it('is not used by putting it down', () => {
    const { onUseDevice, pressed } = setup(withLaptop('windows'), undefined, true)
    fireEvent.click(screenButton())
    fireEvent.click(powerButton())
    expect([onUseDevice.mock.calls, pressed()]).toEqual([[], []])
  })
})

describe('cable tester', () => {
  const lamps = [true, true, false, true, true, true, true, true]

  const testing: VisibleState = {
    ...office,
    tools: [
      { id: 'master', kind: 'testerMain', label: 'MASTER', roomId: 'office' },
      { id: 'remote', kind: 'testerRemote', label: 'REMOTE', roomId: 'office' },
    ],
    devices: [
      ...office.devices,
      { ...device('master', 'testerMain', ['RJ45'], null), lamps },
      { ...device('remote', 'testerRemote', ['RJ45'], null), lamps, powerLight: null },
    ],
    cables: [
      { id: 'p', kind: 'power', ends: [null, null] },
      { id: 'c', kind: 'patch', ends: [port('master', 'RJ45'), port('remote', 'RJ45')] },
    ],
  }

  it('starts over with all lamps when one of them changes, so that they keep their order', () => {
    const { svg, rerender } = setup(testing)
    const shown = () => [...svg.querySelectorAll('.testerMain .lamp')]
    const before = shown()
    rerender({ ...testing, cables: [] })
    expect(shown()).toEqual(before)

    rerender({
      ...testing,
      devices: testing.devices.map((item) =>
        item.lamps ? { ...item, lamps: lamps.with(2, true) } : item,
      ),
    })

    expect(shown().filter((lamp) => before.includes(lamp))).toEqual([])
    expect(shown().map((lamp) => lamp.classList.contains('lit'))).toEqual(Array(8).fill(true))
  })

  it('shows a lamp for every wire, and only the main half has a power light', () => {
    const { svg } = setup(testing)

    expect(
      screen.getByRole('img', { name: 'Lamps of MASTER, lit: 1, 2, 4, 5, 6, 7, 8' }),
    ).toBeTruthy()

    const count = (kind: string, name: string) => svg.querySelectorAll(`.${kind} .${name}`).length

    expect(
      ['testerMain', 'testerRemote'].map((kind) => [
        count(kind, 'lamp'),
        count(kind, 'lamp.lit'),
        count(kind, 'power'),
      ]),
    ).toEqual([
      [8, 7, 1],
      [8, 7, 0],
    ])
  })

  it('can be taken hold of by its body and by its jack, where the player has put it', () => {
    const { svg, down } = setup(testing)
    fireEvent.pointerDown(svg.querySelector('.testerRemote .body')!)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Port RJ45 of REMOTE' }))
    fireEvent.pointerDown(svg.querySelector('.testerMain .body')!)

    expect(down.mock.calls.map(([id]) => id)).toEqual(['remote', 'remote', 'master'])
    expect(down.mock.calls[0]![1]).toMatchObject({ x: 300, y: 200 })
  })

  it('is drawn in front of the power cables and behind the network cables', () => {
    const { svg } = setup(testing)

    const order = [...svg.querySelectorAll('.cord, .tester')].map((item) =>
      item.classList.contains('tester')
        ? 'tester'
        : item.closest('.cable-power')
          ? 'power'
          : 'patch',
    )

    expect(order).toEqual(['power', 'tester', 'tester', 'patch'])
  })
})
