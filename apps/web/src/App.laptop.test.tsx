import { findTicket, tickets } from '@netfixr/content'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import { CLOSING_TIME, DARK_TIME, MENU_SECONDS, STARTING_TIME } from './desktop/use-power.ts'
import { openLocalSession } from './sessions/open-session.ts'

vi.mock('./sound/plug-sounds.ts', () => ({ playPlug: vi.fn() }))

vi.mock('./sound/switch-sounds.ts', () => ({
  playButton: vi.fn(),
  playRocker: vi.fn(),
  playRelay: vi.fn(),
}))

const ticket = findTicket('no-internet-secretariat')!
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

const click = async (name: string | RegExp) => {
  fireEvent.click(button(name))
  await wait(0)
}

/** The laptop that the player sits at. */
const laptop = () => screen.queryByRole('dialog', { name: 'NB-01' })
const inLaptop = () => within(laptop()!)
const powerName = /^Power button of NB-01/

const pressPower = async () => {
  fireEvent.click(inLaptop().getByRole('button', { name: powerName }))
  await wait(0)
}

/** Presses the keys in the menu. */
const chooseWith = (...keys: string[]): void =>
  keys.forEach((key) => fireEvent.keyDown(document.activeElement!, { key }))

/** Takes the laptop out in the room of the ticket and sits down at it. */
beforeEach(async () => {
  vi.useFakeTimers()
  render(<App tickets={tickets} openSession={openLocalSession} initialLocale="en" />)
  await wait(0)
  await click('Use PC-04')
  await click(new RegExp(`^${ticket.text.en.title}`))
  await click('Start working on it')
  await click('Secretariat')
  await click('Tools')
  await click('Admin laptop, NB-01: take out')
  await click('Use NB-01')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  history.replaceState(null, '')
})

/** The one whose desktop is on the screen. */
const systemOf = () => {
  const desktop = laptop()!.querySelector('.desktop')
  return desktop && (desktop.classList.contains('linux') ? 'linux' : 'windows')
}

describe('the laptop', () => {
  it('has to be turned on, and starts Windows when nobody chooses', async () => {
    expect(laptop()!.querySelector('.standby')).toBeTruthy()
    expect(laptop()!.textContent).not.toContain('No signal')
    await pressPower()
    await wait(DARK_TIME)
    expect(laptop()!.textContent).toContain(`in ${MENU_SECONDS} seconds`)

    for (let second = 0; second < MENU_SECONDS; second += 1) {
      await wait(1000)
    }

    expect(laptop()!.textContent).toContain('Starting…')
    await wait(STARTING_TIME)
    expect(systemOf()).toBe('windows')
  })

  it('starts Windows at once when it is chosen', async () => {
    await pressPower()
    await wait(DARK_TIME)
    chooseWith('Enter')
    await wait(STARTING_TIME)
    expect(systemOf()).toBe('windows')
  })

  it('starts Linux when it is chosen, and offers both again after a restart', async () => {
    await pressPower()
    await wait(DARK_TIME)
    chooseWith('ArrowDown', 'Enter')
    await wait(0)
    await wait(STARTING_TIME)
    expect(systemOf()).toBe('linux')
    fireEvent.click(inLaptop().getByRole('button', { name: /^System menu/ }))
    fireEvent.click(inLaptop().getByRole('button', { name: 'Restart' }))
    await wait(CLOSING_TIME)
    await wait(DARK_TIME)
    expect(laptop()!.textContent).toContain('Windows will be started')
  })

  it('can be turned off at once while it shows the menu', async () => {
    await pressPower()
    await wait(DARK_TIME)
    await pressPower()
    expect(laptop()!.querySelector('.standby')).toBeTruthy()
  })

  /** With the command prompt open. */
  const startWindows = async () => {
    await pressPower()
    await wait(DARK_TIME)
    chooseWith('Enter')
    await wait(STARTING_TIME)
    fireEvent.click(inLaptop().getByRole('button', { name: 'Start' }))
    fireEvent.click(inLaptop().getByRole('button', { name: 'Command Prompt' }))
    expect(inLaptop().getByRole('log')).toBeTruthy()
    fireEvent.click(button('Back to the room'))
    await wait(0)
  }

  it('is found as it was left after it was in the bag, but does not open by itself', async () => {
    await startWindows()
    await click('Admin laptop, NB-01: put away')
    expect(screen.queryByRole('button', { name: 'Use NB-01' })).toBeNull()
    await click('Admin laptop, NB-01: take out')
    expect(laptop()).toBeNull()
    await click('Use NB-01')
    expect(inLaptop().getByRole('log')).toBeTruthy()
  })

  it('stands up the player when it is fetched to another room', async () => {
    await click('Open-plan office')
    await click('Admin laptop, NB-01: bring here from: Secretariat')
    await click('Secretariat')
    await click('Admin laptop, NB-01: bring here from: Open-plan office')
    expect(laptop()).toBeNull()
  })

  it('finishes shutting down before it goes into the bag, and is off after that', async () => {
    await startWindows()
    await click(powerName)
    await click('Admin laptop, NB-01: put away')
    await click('Admin laptop, NB-01: take out')
    await click('Use NB-01')
    expect(laptop()!.querySelector('.standby')).toBeTruthy()
    await pressPower()
    await wait(DARK_TIME)
    expect(laptop()!.textContent).toContain('Boot menu')
  })
})
