import { SCENE } from '../office/layout.ts'
import { ToolPicture } from './ToolPicture.tsx'
import type { Carried } from './use-carry.ts'

/**
 * A tool in the player's hand, above everything else. While it is dragged around in the room, the room
 * itself shows it, together with its cable.
 */
export const CarriedTool = ({ carried }: { readonly carried: Carried | null }) =>
  carried && (carried.fromBag || carried.overBag) ? (
    <svg
      className="carried"
      viewBox={`0 ${SCENE.top} ${SCENE.width} ${SCENE.height}`}
      aria-hidden="true"
    >
      <g transform={`translate(${carried.spot.x} ${carried.spot.y})`}>
        <ToolPicture kind={carried.tool.kind} name={carried.tool.label ?? ''} />
      </g>
    </svg>
  ) : null
