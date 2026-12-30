import { afterEach, expect, it, vi } from 'vitest'
import { playButton, playRelay, playRocker } from './switch-sounds.ts'

afterEach(() => void vi.restoreAllMocks())

it('has a sound of its own for the button and for each position of the rocker and of the relay', () => {
  const played: string[] = []

  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this.src.replace(/.*\//, ''))
    return Promise.resolve()
  })

  playButton()
  playRocker('on')
  playRocker('off')
  playRelay('battery')
  playRelay('on')

  expect(played).toEqual([
    expect.stringContaining('power-button'),
    expect.stringContaining('rocker-on'),
    expect.stringContaining('rocker-off'),
    expect.stringContaining('relay-battery'),
    expect.stringContaining('relay-mains'),
  ])
})
