import type { NetworkInfo, VisibleDevice } from '@netfixr/engine'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages.ts'
import { playPrinter, stopPrinter } from '../sound/printer-sound.ts'
import { layoutRoom } from './layout.ts'
import { Printer } from './Printer.tsx'

vi.mock('../sound/printer-sound.ts', () => ({ playPrinter: vi.fn(), stopPrinter: vi.fn() }))

const onDiscardPages = vi.fn()

const network: NetworkInfo = {
  mac: '',
  automatic: false,
  ip: '',
  mask: '',
  gateway: '',
  dns: [],
  status: 'connected',
}

const draw = (printedPages: readonly string[] | undefined, isRunning = true) => {
  const printer: VisibleDevice = {
    id: 'printer',
    kind: 'printer',
    label: 'PRN-01',
    ports: [],
    powerLight: 'on',
    powerButton: true,
    rocker: null,
    ...(isRunning ? { panel: { network, starts: 0 } } : {}),
    ...(printedPages ? { printedPages } : {}),
  }

  return (
    <svg>
      <Printer
        placed={layoutRoom([printer], 'left').devices[0]!}
        phase={undefined}
        isPrinting={false}
        t={messages.en}
        onUse={() => undefined}
        onPressPower={() => undefined}
        onDiscardPages={onDiscardPages}
      />
    </svg>
  )
}

/** The computers on the pages that can be seen, that on top last. Those coming out have a star. */
const readPages = () =>
  [...document.querySelectorAll('.printed-page')].map(
    (page) =>
      `${page.querySelector('.page-computer')!.textContent}${page.classList.contains('new') ? '*' : ''}`,
  )

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('the printed pages', () => {
  it('are seen coming out, except for those that were there before', () => {
    const { rerender } = render(draw(undefined))
    expect(readPages()).toEqual([])
    rerender(draw(['PC-01']))
    expect(readPages()).toEqual(['PC-01*'])
    cleanup()
    const later = render(draw(['PC-01']))
    later.rerender(draw(['PC-01', 'PC-02']))
    expect(readPages()).toEqual(['PC-01', 'PC-02*'])
  })

  it('cover each other when there are many', () => {
    render(draw(['PC-01', 'PC-02', 'PC-03', 'PC-04']))
    expect(readPages()).toEqual(['PC-02', 'PC-03', 'PC-04'])
  })
})

describe('throwing the pages away', () => {
  const button = () =>
    screen.queryByRole('button', { name: 'Throw away the printed pages, PC-02 on top' })

  it('takes a click or a key, when there are any', () => {
    const { rerender } = render(draw(undefined))
    expect(button()).toBeNull()
    rerender(draw(['PC-01', 'PC-02']))
    fireEvent.click(button()!)
    fireEvent.keyDown(button()!, { key: 'Enter' })
    expect(onDiscardPages).toHaveBeenCalledTimes(2)
  })

  it('makes room for new ones, which are seen and heard', () => {
    const { rerender } = render(draw(['PC-01', 'PC-02']))
    rerender(draw(undefined))
    expect(readPages()).toEqual([])
    expect(playPrinter).not.toHaveBeenCalled()
    rerender(draw(['PC-02']))
    expect(readPages()).toEqual(['PC-02*'])
    expect(playPrinter).toHaveBeenCalledOnce()
  })
})

describe('the sound of the printer', () => {
  it('is heard with every page that comes out, but not for those that were there before', () => {
    const { rerender } = render(draw(['PC-01']))
    expect(playPrinter).not.toHaveBeenCalled()
    rerender(draw(['PC-01', 'PC-02']))
    expect(playPrinter).toHaveBeenCalledOnce()
    rerender(draw(['PC-01', 'PC-02']))
    expect(playPrinter).toHaveBeenCalledOnce()
    rerender(draw(['PC-01', 'PC-02', 'PC-01']))
    expect(playPrinter).toHaveBeenCalledTimes(2)
  })

  it('stops when the printer is turned off, or when the player leaves', () => {
    const { rerender, unmount } = render(draw(['PC-01']))
    expect(stopPrinter).not.toHaveBeenCalled()
    rerender(draw(['PC-01'], false))
    expect(stopPrinter).toHaveBeenCalledOnce()
    rerender(draw(['PC-01']))
    unmount()
    expect(stopPrinter).toHaveBeenCalledTimes(2)
  })
})
