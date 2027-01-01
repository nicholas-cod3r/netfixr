import type { VisibleDevice } from '@netfixr/engine'
import { powerTexts } from '../desktop/PowerScreen.tsx'
import type { PowerPhase } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import { middleOf } from './activate.ts'
import type { PlacedDevice, Point } from './layout.ts'
import { PowerButton } from './PowerButton.tsx'

interface Props {
  readonly placed: PlacedDevice
  readonly phase: PowerPhase | undefined
  readonly t: Messages
  readonly onUse: (position: Point) => void
  readonly onPressPower: () => void
}

/** The lines on the small screen, none of them while it is dark. */
const readScreen = ({ panel }: VisibleDevice, phase: PowerPhase | undefined): readonly string[] => {
  if (!panel || phase === 'dark' || phase === 'menu') {
    return []
  }

  return phase ? [powerTexts[phase]] : ['Ready', panel.network.ip]
}

/** Stands on the cabinet. Its ports are on the side that faces the player, as those of the computers. */
export const Printer = ({
  placed: { device, x, y, width },
  phase,
  t,
  onUse,
  onPressPower,
}: Props) => {
  const lines = readScreen(device, phase)

  return (
    <g className="device printer" transform={`translate(${x} ${y})`}>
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
