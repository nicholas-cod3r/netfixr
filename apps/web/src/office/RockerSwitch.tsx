import type { VisibleDevice } from '@netfixr/engine'
import type { Messages } from '../i18n/messages.ts'
import { onActivate } from './activate.ts'

interface HalfProps {
  readonly side: 'top' | 'bottom'
  readonly pressed: boolean
}

/**
 * One half of the tilting cap, from the axle in the middle outwards. The pressed one goes back into
 * the frame, so it looks shorter and narrower; the raised one fills the frame and shows its edge.
 */
const Half = ({ side, pressed }: HalfProps) => {
  const [y, width] = pressed ? [15.5, 9.5] : [18, 12]
  const edge = pressed ? 15.5 : 22
  return (
    <g className={pressed ? 'rocker-half pressed' : 'rocker-half'}>
      <g transform={side === 'top' ? 'scale(1 -1)' : undefined}>
        <path className="rocker-face" d={`M -11 0 H 11 L ${width} ${y} H ${-width} Z`} />
        <path
          className="rocker-edge"
          d={`M ${-width} ${y} H ${width} L ${width - 1} ${edge} H ${1 - width} Z`}
        />
        {side === 'top' ? (
          <path className="rocker-mark" d={`M 0 ${y / 2 - 4} V ${y / 2 + 5}`} />
        ) : (
          <circle className="rocker-mark" cy={y / 2 + 0.5} r={4.5} />
        )}
      </g>
    </g>
  )
}

interface Props {
  readonly device: VisibleDevice
  readonly t: Messages
  readonly x: number
  readonly y: number
  readonly onPress: () => void
}

/** Shows its position by the half that is pressed in, and electricity by its red light. */
export const RockerSwitch = ({ device, t, x, y, onPress }: Props) => {
  const label = t.rockerSwitch(device.label, device.powerLight)
  const isOn = device.rocker === 'on'
  return (
    <g
      className={device.powerLight === 'on' ? 'rocker lit' : 'rocker'}
      role="switch"
      aria-checked={isOn}
      tabIndex={0}
      aria-label={label}
      transform={`translate(${x} ${y})`}
      onClick={onPress}
      onKeyDown={onActivate(onPress)}
    >
      <title>{label}</title>
      <rect className="rocker-frame" x={-17} y={-27} width={34} height={54} rx={3} />
      <rect className="rocker-well" x={-13} y={-23} width={26} height={46} rx={2} />
      <Half side="top" pressed={isOn} />
      <Half side="bottom" pressed={!isOn} />
    </g>
  )
}
