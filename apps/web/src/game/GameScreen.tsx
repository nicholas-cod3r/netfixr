import type { TicketText } from '@netfixr/content'
import type { GameSession, VisibleState } from '@netfixr/engine'
import { useState } from 'react'
import type { PlugSpots } from '../cabling/cabling.ts'
import { Monitor } from '../desktop/Monitor.tsx'
import type { Messages } from '../i18n/messages.ts'
import type { Point } from '../office/layout.ts'
import { RoomView } from '../office/RoomView.tsx'
import { playClick } from '../sound/click.ts'
import { Terminal } from '../terminal/Terminal.tsx'
import { TicketDrawer } from '../tickets/TicketDrawer.tsx'
import { Hint } from './Hint.tsx'
import { useGame } from './use-game.ts'

interface Props {
  readonly session: GameSession
  readonly initialView: VisibleState
  readonly text: TicketText
  readonly t: Messages
}

export const GameScreen = ({ session, initialView, text, t }: Props) => {
  const game = useGame(session, initialView, (command) => {
    if (command.type === 'plugCable') {
      void playClick()
    }
  })

  const [usedDeviceId, setUsedDeviceId] = useState<string | null>(null)
  /** Where the screen of the used computer is on the page: the monitor window grows out of it. */
  const [origin, setOrigin] = useState<Point>({ x: 0, y: 0 })
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({})
  /** Kept here, so that loose cables are found where they were left after visiting another room. */
  const [spots, setSpots] = useState<Readonly<Record<string, PlugSpots>>>({})
  const [ticketOpen, setTicketOpen] = useState(true)
  const [hintOpen, setHintOpen] = useState(true)
  const { view } = game
  const used = view.devices.find((device) => device.id === usedDeviceId)

  return (
    <main className="game">
      <TicketDrawer
        text={text}
        open={ticketOpen}
        t={t}
        onToggle={() => setTicketOpen(!ticketOpen)}
        onCloseTicket={() => void game.closeTicket()}
      />
      <div className="office">
        <nav aria-label={t.rooms}>
          {view.rooms.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-current={id === view.currentRoomId ? 'location' : undefined}
              onClick={() => void game.run({ type: 'move', roomId: id })}
            >
              {text.rooms[id]}
            </button>
          ))}
        </nav>
        {/* While a computer is in use, messages appear on it instead. */}
        <p role="status" className={game.notice === 'solved' ? 'toast solved' : 'toast'}>
          {!used && game.notice && t.notices[game.notice]}
        </p>
        <RoomView
          key={view.currentRoomId}
          view={view}
          t={t}
          spots={spots}
          onPlace={(cableId, placed) => setSpots((current) => ({ ...current, [cableId]: placed }))}
          onCommands={(commands) => game.run(...commands)}
          onUseDevice={(deviceId, position) => {
            setOrigin(position)
            game.dismissNotice()
            setUsedDeviceId(deviceId)
          }}
        />
        <Hint open={hintOpen} t={t} onToggle={() => setHintOpen(!hintOpen)} />
        {used?.terminal && (
          <Monitor
            label={used.label}
            origin={origin}
            notice={game.notice}
            t={t}
            onLeave={() => setUsedDeviceId(null)}
          >
            <Terminal
              entries={used.terminal}
              input={drafts[used.id] ?? ''}
              t={t}
              onInput={(input) => setDrafts((current) => ({ ...current, [used.id]: input }))}
              onRun={(input) => void game.run({ type: 'runTerminal', deviceId: used.id, input })}
            />
          </Monitor>
        )}
      </div>
    </main>
  )
}
