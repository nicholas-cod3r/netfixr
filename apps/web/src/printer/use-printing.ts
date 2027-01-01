import type { VisibleDevice, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState } from 'react'

/** Until the page is out and the motor slows down. Pages that follow each other come sooner than that. */
export const PRINTING_TIME = 4000

interface Printing {
  readonly isPrinting: (device: VisibleDevice) => boolean
  /** Has to be told about every change that the time brings, because that is when pages come out. */
  readonly watch: (before: VisibleState, after: VisibleState) => void
}

const countPages = ({ printedPages }: VisibleDevice): number => printedPages?.length ?? 0

/** The simulation knows no time: printing a page takes time only here. */
export const usePrinting = (): Printing => {
  const [printing, setPrinting] = useState<ReadonlySet<string>>(new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const running = timers.current
    return () => running.forEach((timer) => clearTimeout(timer))
  }, [])

  const finish = (printerId: string): void =>
    setPrinting((current) => new Set([...current].filter((id) => id !== printerId)))

  return {
    isPrinting: ({ id }) => printing.has(id),
    watch: (before, after) => {
      for (const device of after.devices) {
        const { id } = device
        const earlier = before.devices.find((item) => item.id === id)

        if (!earlier || countPages(device) <= countPages(earlier)) {
          continue
        }

        clearTimeout(timers.current.get(id))

        timers.current.set(
          id,
          setTimeout(() => finish(id), PRINTING_TIME),
        )

        setPrinting((current) => new Set(current).add(id))
      }
    },
  }
}
