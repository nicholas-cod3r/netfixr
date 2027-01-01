import type { VisibleDevice } from '@netfixr/engine'
import { useEffect, useState } from 'react'
import { powerTexts } from '../desktop/PowerScreen.tsx'
import type { PowerPhase } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import { middleOf, onActivate } from './activate.ts'
import { playPrinter, stopPrinter } from '../sound/printer-sound.ts'
import type { PlacedDevice, Point } from './layout.ts'
import { PowerButton } from './PowerButton.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly phase: PowerPhase | undefined
  readonly isPrinting: boolean
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
  readonly onDiscardPages: () => void
}

/** The lines on the small screen, none of them while it is dark. */
const readScreen = (
  { panel }: VisibleDevice,
  phase: PowerPhase | undefined,
  isPrinting: boolean,
): readonly string[] => {
  if (!panel || phase === 'dark' || phase === 'menu') {
    return []
  }

  return phase ? [powerTexts[phase]] : [isPrinting ? 'Printing…' : 'Ready', panel.network.ip]
}

/** As many pages are drawn as can be told apart. */
const VISIBLE_PAGES = 3

/** Stands on the cabinet. Its ports are on the side that faces the player, as those of the computers. */
export const Printer = ({
  placed: { device, x, y, width },
  phase,
  isPrinting,
  t,
  onUse,
  onPressPower,
  onDiscardPages,
}: Props) => {
  const lines = readScreen(device, phase, isPrinting)
  const pages = device.printedPages ?? []
  /** How many were there when the player came in. Only the others are seen coming out. */
  const [earlier, setEarlier] = useState(pages.length)
  /** As it was the last time. */
  const [printed, setPrinted] = useState(pages.length)

  if (printed !== pages.length) {
    setPrinted(pages.length)

    // They have been thrown away, so all that comes now is new.
    if (pages.length < printed) {
      setEarlier(0)
    }
  }

  useEffect(() => {
    if (printed > earlier) {
      playPrinter()
    }
  }, [printed, earlier])

  const isRunning = device.panel !== undefined

  // It falls silent when it is turned off, or when the player leaves the room.
  useEffect(() => (isRunning ? stopPrinter : undefined), [isRunning])

  const discardLabel = t.discardPages(pages[printed - 1] ?? '')

  return (
    <g className="device printer" transform={`translate(${x} ${y})`}>
      {/* Where the printed pages arrive, standing on their edge, so that they can be read. */}
      {/* A page is higher than the printer, which would not hide all of it. */}
      <clipPath id="beside-printer">
        <rect x={-110} y={-15} width={114} height={120} />
      </clipPath>
      {printed > 0 && (
        <g
          className="printed-pages"
          clipPath="url(#beside-printer)"
          role="button"
          tabIndex={0}
          aria-label={discardLabel}
          onClick={onDiscardPages}
          onKeyDown={onActivate(onDiscardPages)}
        >
          <title>{discardLabel}</title>
          {pages.map(
            (computer, index) =>
              index >= printed - VISIBLE_PAGES && (
                <g
                  key={index}
                  transform={`translate(${(printed - 1 - index) * -4} ${(printed - 1 - index) * -4})`}
                >
                  <g className={index >= earlier ? 'printed-page new' : 'printed-page'}>
                    <rect className="paper" x={-76} y={12} width={60} height={76} />
                    <text x={-46} y={30}>
                      Test page
                    </text>
                    <text className="page-computer" x={-46} y={48}>
                      {computer}
                    </text>
                    <path className="print" d="M -68 59 H -24 M -68 66 H -24 M -68 73 H -40" />
                  </g>
                </g>
              ),
          )}
        </g>
      )}
      <path className="output-tray" d="M 10 92 H -84 Q -92 92 -92 84 V 74 H -87 V 84 H 10 Z" />
      {/* The tray, with a sheet of A4 in it. The lower part of both is inside. */}
      <path
        className="paper-tray"
        d="M 27 20 L 31 -30 Q 32 -36 38 -36 H 112 Q 118 -36 119 -30 L 123 20 Z"
      />
      <rect className="paper" x={38} y={-46} width={74} height={105} />
      <path className="paper-guide" d="M 30 2 H 41 V 20 H 30 Z M 109 2 H 120 V 20 H 109 Z" />
      <rect className="body" y={14} width={width} height={82} rx={8} />
      <path className="print-slot" d={`M 12 50 H ${width - 12}`} />
      <rect className="foot" x={14} y={95} width={22} height={5} />
      <rect className="foot" x={width - 36} y={95} width={22} height={5} />
      <text x={10} y={82}>
        {device.label}
      </text>
      <g
        className="panel-screen"
        role="button"
        tabIndex={0}
        aria-label={t.openTerminal(device.label)}
        onClick={(event) => onUse(middleOf(event.currentTarget))}
        onKeyDown={(event) => event.key === 'Enter' && onUse(middleOf(event.currentTarget))}
      >
        <rect
          className={lines.length > 0 ? 'lcd' : 'lcd dark'}
          x={10}
          y={20}
          width={96}
          height={25}
          rx={2}
        />
        {lines.map((line, index) => (
          <text key={index} x={15} y={30 + index * 11}>
            {line}
          </text>
        ))}
      </g>
      <PowerButton device={device} t={t} x={128} y={32} radius={10} onPress={onPressPower} />
    </g>
  )
}
