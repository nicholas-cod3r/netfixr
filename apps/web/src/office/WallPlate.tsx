import type { ReactNode } from 'react'
import type { PlacedDevice } from './layout.ts'

interface Props {
  readonly className: string
  readonly placed: PlacedDevice
  /** What is on it, drawn at full size. */
  readonly children: (width: number, height: number) => ReactNode
}

/** The plate of anything that is mounted in the wall. */
export const WallPlate = ({ className, placed, children }: Props) => {
  const { x, y, scale } = placed
  const [width, height] = [placed.width / scale, placed.height / scale]

  return (
    <g className={`device ${className}`} transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect className="plate-shadow" x={3} y={4} width={width} height={height} rx={8} />
      <rect className="plate" width={width} height={height} rx={8} />
      {children(width, height)}
    </g>
  )
}
