import type { ToolKind } from '@netfixr/engine'
import { Rj45Jack } from '../cabling/Rj45.tsx'
import { CoiledCable } from './CoiledCable.tsx'
import { LAPTOP_SIZE, LaptopBase, LaptopLid } from './LaptopShape.tsx'
import { TESTER_SIZES, TesterShape } from './TesterShape.tsx'

interface Props {
  readonly kind: ToolKind
  /** What is written on a tester or a laptop. */
  readonly name: string
}

const noLamps = Array<boolean>(8).fill(false)

/** A tool that is not in use; a tester together with its jack. */
export const ToolPicture = ({ kind, name }: Props) => {
  if (kind === 'patchCable') {
    return <CoiledCable />
  }

  if (kind === 'laptop') {
    const { jack } = LAPTOP_SIZE
    return (
      <g className="laptop">
        <LaptopBase name={name} />
        <LaptopLid lit={false} />
        <g transform={`translate(${jack.x} ${jack.y}) scale(${jack.scale})`}>
          <Rj45Jack led={null} index={0} low />
        </g>
      </g>
    )
  }

  const { x, y } = TESTER_SIZES[kind].jack
  return (
    <g className={`tester ${kind}`}>
      <TesterShape kind={kind} name={name} lamps={noLamps} />
      <g transform={`translate(${x} ${y})`}>
        <Rj45Jack led={null} index={0} />
      </g>
    </g>
  )
}
