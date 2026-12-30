import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PowerScreen } from './PowerScreen.tsx'
import { systems } from './systems.ts'

afterEach(cleanup)

describe('PowerScreen', () => {
  it.each(['windows', 'linux'] as const)('shows the sign of %s only while it starts', (system) => {
    const { Icon } = systems[system]

    const draw = (phase: 'starting' | 'restart' | 'dark') => {
      const { container, unmount } = render(
        <PowerScreen system={system} icon={<Icon />} phase={phase} />,
      )

      const drawn = [container.querySelectorAll('svg').length, container.textContent]
      unmount()
      return drawn
    }

    expect([draw('starting'), draw('restart'), draw('dark')]).toEqual([
      [1, 'Starting…'],
      [0, 'Restarting'],
      [0, ''],
    ])
  })
})
