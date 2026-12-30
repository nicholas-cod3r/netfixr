import type { VisibleTool } from '@netfixr/engine'
import { useState } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { Drawer } from '../ui/Drawer.tsx'
import { TOOL_SIZES } from './tool-sizes.ts'
import { ToolPicture } from './ToolPicture.tsx'
import { TOOL_BAG_ID, type Carry } from './use-carry.ts'

interface Props {
  readonly tools: readonly VisibleTool[]
  readonly currentRoomId: string
  readonly roomNames: Readonly<Record<string, string>>
  readonly t: Messages
  readonly carry: Carry
  readonly onPlace: (toolId: string) => void
  readonly onPack: (toolId: string) => void
}

/**
 * What the player carries around. A tool can be dragged out, or a click puts it into the room and the
 * next one puts it back. The place of a tool that has been taken out is empty.
 */
export const ToolBag = ({ tools, currentRoomId, roomNames, t, carry, onPlace, onPack }: Props) => {
  const [open, setOpen] = useState(false)
  const { carried, handlersFor, wasDragged } = carry
  return (
    <Drawer
      id={TOOL_BAG_ID}
      label={t.tools}
      side="left"
      // Opens by itself for a tool that is on its way back.
      open={open || carried !== null}
      receiving={!!carried && carried.overBag && !carried.fromBag}
      onToggle={() => setOpen(!open)}
    >
      {tools.map((tool) => {
        const { id, kind, label, roomId } = tool
        const { width, height } = TOOL_SIZES[kind]
        const isHere = roomId === currentRoomId
        const isOut = roomId !== null || carried?.tool.id === id

        const action = isHere
          ? t.putAway
          : roomId === null
            ? t.takeOut
            : t.bringHere(roomNames[roomId]!)

        const name = `${label === null ? t.spareCable : `${t.cableTester}, ${label}`}: ${action}`
        return (
          <button
            key={id}
            type="button"
            className={isOut ? 'tool taken' : 'tool'}
            aria-label={name}
            onClick={() => {
              if (!wasDragged()) {
                ;(isHere ? onPack : onPlace)(id)
              }
            }}
            {...(isHere ? {} : handlersFor(tool, null))}
          >
            {/* All at the same scale, so that the larger tool looks larger here too. */}
            <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} width={width * 0.62}>
              <ToolPicture kind={kind} name="" />
            </svg>
            {!carried && (
              <span className="tool-tip" aria-hidden="true">
                {name}
              </span>
            )}
          </button>
        )
      })}
    </Drawer>
  )
}
