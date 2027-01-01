import { useEffect, useEffectEvent } from 'react'

/**
 * Tells while something is open that the player has pressed somewhere else. The press still does there what
 * it always does.
 *
 * @param inside - Selects what may be pressed without closing it.
 */
export const usePressOutside = (open: boolean, inside: string, onPress: () => void): void => {
  const press = useEffectEvent((event: PointerEvent) => {
    if (!(event.target as Element).closest(inside)) {
      onPress()
    }
  })

  useEffect(() => {
    if (!open) {
      return
    }

    // Before anything in the room can keep the event for itself.
    document.addEventListener('pointerdown', press, true)
    return () => document.removeEventListener('pointerdown', press, true)
  }, [open])
}
