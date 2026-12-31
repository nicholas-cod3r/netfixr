import type { OperatingSystem } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { BootMenu } from './BootMenu.tsx'

afterEach(cleanup)

const setup = (secondsLeft = 10, live = true) => {
  const onChoose = vi.fn()

  const Menu = () => {
    const [selected, setSelected] = useState<OperatingSystem>('windows')
    return (
      <BootMenu
        preset="windows"
        other="linux"
        selected={selected}
        secondsLeft={secondsLeft}
        live={live}
        onSelect={setSelected}
        onChoose={onChoose}
      />
    )
  }

  const { container } = render(
    <>
      <Menu />
      <button type="button">beside</button>
    </>,
  )

  return { onChoose, container, user: userEvent.setup() }
}

const selected = () => screen.getByRole('option', { selected: true }).textContent

it('is used with the arrow keys and Enter', async () => {
  const { onChoose, user } = setup()
  expect(selected()).toBe('Windows')
  await user.keyboard('{ArrowDown}')
  expect(selected()).toBe('Linux')
  await user.keyboard('{ArrowDown}{Enter}')
  await user.keyboard('a{ArrowUp}')
  expect(selected()).toBe('Windows')
  await user.keyboard('{Enter}')
  expect(onChoose.mock.calls).toEqual([['linux'], ['windows']])
})

it('takes no notice of the mouse, and goes on with the keyboard after a click', async () => {
  const { onChoose, user, container } = setup()
  await user.click(screen.getByRole('option', { name: 'Linux' }))
  expect([selected(), onChoose.mock.calls]).toEqual(['Windows', []])

  for (const place of [container.querySelector('p')!, document.body]) {
    await user.click(place)
    await user.keyboard('{ArrowDown}')
    expect(selected()).toBe('Linux')
    await user.keyboard('{ArrowUp}')
  }
})

it('gets no keys as the picture in the room', async () => {
  const { onChoose, user, container } = setup(10, false)
  expect(container.contains(document.activeElement)).toBe(false)
  await user.keyboard('{ArrowDown}{Enter}')
  expect([selected(), onChoose.mock.calls]).toEqual(['Windows', []])
})

it('leaves the keys to a button that is in use', () => {
  const { onChoose } = setup()
  fireEvent.keyDown(screen.getByRole('button', { name: 'beside' }), { key: 'Enter' })
  expect(onChoose).not.toHaveBeenCalled()
})

it.each([
  [10, 'in 10 seconds.'],
  [1, 'in 1 second.'],
])('tells how long it waits for the player: %d', (secondsLeft, text) =>
  expect(setup(secondsLeft).container.textContent).toContain(
    `Windows will be started automatically ${text}`,
  ),
)
