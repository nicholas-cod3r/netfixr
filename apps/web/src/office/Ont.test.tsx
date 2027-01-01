import type { OntPhase, VisibleDevice } from '@netfixr/engine'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { layoutRoom } from './layout.ts'
import { Ont } from './Ont.tsx'

const setup = (phase: OntPhase | undefined): Element => {
  const ont: VisibleDevice = {
    id: 'ont',
    kind: 'ont',
    label: 'ISP-01',
    ports: [],
    powerLight: phase ? 'on' : 'off',
    powerButton: false,
    rocker: null,
    ...(phase ? { ont: phase } : {}),
  }

  const router: VisibleDevice = { ...ont, id: 'router', kind: 'router' }
  const [placed] = layoutRoom([ont, router], 'left').devices

  return render(
    <svg>
      <Ont placed={placed!} side="front" t={messages.en} />
    </svg>,
  ).container
}

afterEach(cleanup)

it.each<[OntPhase | undefined, string[], string]>([
  [undefined, ['off', 'off', 'off'], 'none'],
  ['starting', ['on', 'off', 'off'], 'POWER'],
  ['registering', ['on', 'blinking', 'off'], 'POWER'],
  ['online', ['on', 'on', 'off'], 'POWER, PON'],
  ['lost', ['on', 'off', 'alarm'], 'POWER, LOS'],
])('while it is %s, POWER, PON and LOS are %j', (phase, looks, lit) => {
  const container = setup(phase)

  expect(
    [...container.querySelectorAll('.power')].map((lamp) =>
      lamp.getAttribute('class')!.replace('power ', ''),
    ),
  ).toEqual(looks)

  expect(container.querySelector('[role=img]')!.getAttribute('aria-label')).toBe(
    `Lamps of ISP-01, lit: ${lit}`,
  )
})
