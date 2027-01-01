import type { VisibleTool } from '@netfixr/engine'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { ToolBag } from './ToolBag.tsx'
import type { Carry } from './use-carry.ts'

afterEach(cleanup)

const tool = (id: string, roomId: string | null): VisibleTool => ({
  id,
  kind: 'testerMain',
  label: id.toUpperCase(),
  roomId,
})

const idle: Carry = {
  carried: null,
  spots: {},
  handlersFor: () => ({
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerLeave: vi.fn(),
    onPointerUp: vi.fn(),
    onPointerCancel: vi.fn(),
  }),
  wasDragged: () => false,
  cable: { hold: vi.fn(), drop: vi.fn(), letGo: vi.fn() },
}

const laptop: VisibleTool = { id: 'nb', kind: 'laptop', label: 'NB', roomId: null }
const spare: VisibleTool = { id: 'spare', kind: 'patchCable', label: null, roomId: null }

/** Closed at first. */
const Bag = (props: Omit<ComponentProps<typeof ToolBag>, 'open' | 'onToggle'>) => {
  const [open, setOpen] = useState(false)
  return <ToolBag {...props} open={open} onToggle={() => setOpen(!open)} />
}

it('offers for every tool what can be done with it, and tells where it is', async () => {
  const user = userEvent.setup()
  const [onPlace, onPack] = [vi.fn(), vi.fn()]

  const { container } = render(
    <Bag
      tools={[tool('here', 'office'), tool('bag', null), tool('away', 'rack'), laptop, spare]}
      currentRoomId="office"
      roomNames={{ office: 'Office', rack: 'Server room' }}
      t={messages.en}
      carry={idle}
      onPlace={onPlace}
      onPack={onPack}
    />,
  )

  const toggle = screen.getByRole('button', { name: 'Tools' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  await user.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  const tools = container.querySelectorAll<HTMLElement>('.tool')

  expect([...tools].map((item) => [item.getAttribute('aria-label'), item.className])).toEqual([
    ['Cable tester, HERE: put away', 'tool taken'],
    ['Cable tester, BAG: take out', 'tool'],
    ['Cable tester, AWAY: bring here from: Server room', 'tool taken'],
    ['Admin laptop, NB: take out', 'tool'],
    ['Spare UTP cable: take out', 'tool'],
  ])

  for (const item of tools) {
    await user.click(item)
  }

  expect(onPack.mock.calls).toEqual([['here']])
  expect(onPlace.mock.calls).toEqual([['bag'], ['away'], ['nb'], ['spare']])
  await user.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
})

describe('dragging', () => {
  const away = tool('away', 'rack')

  const show = (change: Partial<Carry>, ...tools: VisibleTool[]) =>
    render(
      <Bag
        tools={tools}
        currentRoomId="office"
        roomNames={{ rack: 'Server room' }}
        t={messages.en}
        carry={{ ...idle, ...change }}
        onPlace={onPlace}
        onPack={onPack}
      />,
    ).container

  const onPlace = vi.fn()
  const onPack = vi.fn()

  it('is not taken for a click', async () => {
    const container = show({ wasDragged: () => true }, tool('bag', null))
    await userEvent.setup().click(container.querySelector('.tool')!)
    expect(onPlace).not.toHaveBeenCalled()
  })

  it('is possible for every tool that is not in the room already', () => {
    const handlersFor = vi.fn(idle.handlersFor)
    const [bag, here] = [tool('bag', null), tool('here', 'office')]
    show({ handlersFor }, bag, here, away)

    expect(handlersFor.mock.calls).toEqual([
      [bag, null],
      [away, null],
    ])
  })

  it.each([
    ['out of the bag', true, true, false],
    ['around in the room', false, false, false],
    ['back to the bag', false, true, true],
  ])('opens the bag for a tool that is dragged %s', (_name, fromBag, overBag, receiving) => {
    const dragged = tool('bag', fromBag ? null : 'office')
    const carried = { tool: dragged, spot: { x: 0, y: 0 }, fromBag, overBag }
    const container = show({ carried }, dragged)
    const drawer = container.querySelector('.drawer')!
    expect(drawer.classList.contains('open')).toBe(true)
    expect(drawer.classList.contains('receiving')).toBe(receiving)
    expect(container.querySelector('.tool')!.className).toBe('tool taken')
    expect(container.querySelector('.tool-tip')).toBeNull()
  })
})

it('shows the main half larger than the other', () => {
  const { container } = render(
    <Bag
      tools={[tool('main', null), { ...tool('remote', null), kind: 'testerRemote' }]}
      currentRoomId="office"
      roomNames={{}}
      t={messages.en}
      carry={idle}
      onPlace={vi.fn()}
      onPack={vi.fn()}
    />,
  )

  const [main, remote] = [...container.querySelectorAll('svg')].map((icon) =>
    Number(icon.getAttribute('width')),
  )

  expect(main).toBeGreaterThan(remote! * 1.2)
})
