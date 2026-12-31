import type { OperatingSystem } from '@netfixr/engine'
import { useEffect, useEffectEvent, useRef } from 'react'
import { systems } from './systems.ts'

interface Props {
  /** The one that starts when the time is over. */
  readonly preset: OperatingSystem
  readonly other: OperatingSystem
  readonly selected: OperatingSystem
  readonly secondsLeft: number
  /** False for the picture of it in the room, which gets no keys. */
  readonly live: boolean
  readonly onSelect: (system: OperatingSystem) => void
  readonly onChoose: (system: OperatingSystem) => void
}

/**
 * Where the player chooses between the two systems of a computer, before either of them starts. As on a
 * real computer it is only text and knows no mouse.
 */
export const BootMenu = ({
  preset,
  other,
  selected,
  secondsLeft,
  live,
  onSelect,
  onChoose,
}: Props) => {
  const menu = useRef<HTMLDivElement>(null)

  // So that a button that was pressed before does not get the Enter key.
  useEffect(() => {
    if (live) {
      menu.current!.focus()
    }
  }, [live])

  const press = useEffectEvent((event: KeyboardEvent): void => {
    // Beside the computer, the keys belong to what is in use there.
    if ((event.target as Element).closest('button, select')) {
      return
    }

    switch (event.key) {
      case 'ArrowUp':
        onSelect(preset)
        break
      case 'ArrowDown':
        onSelect(other)
        break
      case 'Enter':
        onChoose(selected)
        break
      default:
        return
    }

    event.preventDefault()
  })

  // Wherever the player has clicked, the keyboard still belongs to the menu.
  useEffect(() => {
    if (!live) {
      return undefined
    }

    const listener = (event: KeyboardEvent): void => press(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [live])

  return (
    <div ref={menu} className="boot-menu" tabIndex={-1}>
      <h2>Boot menu</h2>
      <ul role="listbox" aria-label="Installed systems">
        {[preset, other].map((system) => (
          <li key={system} role="option" aria-selected={system === selected}>
            {systems[system].name}
          </li>
        ))}
      </ul>
      <p>
        Use the ↑ and ↓ keys to select a system, and press Enter to start it.
        <br />
        {systems[preset].name} will be started automatically in{' '}
        <span className="seconds">{secondsLeft}</span> {secondsLeft === 1 ? 'second' : 'seconds'}.
      </p>
    </div>
  )
}
