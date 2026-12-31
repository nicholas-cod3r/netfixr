import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ScPlug } from './Sc.tsx'

afterEach(cleanup)

it.each([
  [true, 0],
  [false, 1],
])('hides the tip of an optical plug in a port: %s', (pluggedIn, tips) => {
  const { container } = render(
    <svg>
      <ScPlug pluggedIn={pluggedIn} />
    </svg>,
  )

  expect(container.querySelectorAll('.sc-ferrule')).toHaveLength(tips)
})
