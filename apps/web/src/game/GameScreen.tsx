import type { TicketText } from '@netfixr/content'
import type { GameSession, VisibleDevice, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PlugSpots } from '../cabling/cabling.ts'
import { newDesktop, type DesktopState } from '../desktop/desktop-state.ts'
import { Desktop } from '../desktop/Desktop.tsx'
import { Monitor } from '../desktop/Monitor.tsx'
import { PowerScreen } from '../desktop/PowerScreen.tsx'
import { screenKey, usePower } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import type { Point } from '../office/layout.ts'
import { RoomView } from '../office/RoomView.tsx'
import { createRoomSounds } from '../sound/room-sounds.ts'
import { playButton } from '../sound/switch-sounds.ts'
import { CarriedTool } from '../tools/CarriedTool.tsx'
import { ToolBag } from '../tools/ToolBag.tsx'
import { useCarry } from '../tools/use-carry.ts'
import { TicketDrawer } from '../tickets/TicketDrawer.tsx'
import { Hint } from './Hint.tsx'
import { Technician } from './Technician.tsx'
import { useGame } from './use-game.ts'

interface Props {
  readonly session: GameSession
  readonly initialView: VisibleState
  readonly text: TicketText
  readonly t: Messages
  readonly onSolved: () => void
  /** Back to the list of tickets. */
  readonly onLeave: () => void
}

export const GameScreen = ({ session, initialView, text, t, onSolved, onLeave }: Props) => {
  const [closed, setClosed] = useState(false)

  const [sounds] = useState(createRoomSounds)
  useEffect(() => sounds.stop, [sounds])

  const power = usePower()

  const game = useGame(
    session,
    initialView,
    (command, before, after) => {
      sounds.play(command, before, after)
      power.watch(before, after)
    },
    () => {
      setClosed(true)
      onSolved()
    },
  )

  const [usedDeviceId, setUsedDeviceId] = useState<string | null>(null)
  /** Where the screen of the used computer is on the page: the monitor window grows out of it. */
  const [origin, setOrigin] = useState<Point>({ x: 0, y: 0 })

  /** By screen, so that everything is found as it was left, but nothing outlives a restart. */
  const [desktops, setDesktops] = useState<Readonly<Record<string, DesktopState>>>({})

  /** By room and cable. Kept here, so that loose cables are found where they were left. */
  const [spots, setSpots] = useState<Readonly<Record<string, Readonly<Record<string, PlugSpots>>>>>(
    {},
  )

  const [ticketOpen, setTicketOpen] = useState(true)
  /** They open in the same place, so only one at a time. */
  const [help, setHelp] = useState<'hint' | 'technician' | null>(null)
  const { view } = game
  const used = view.devices.find((device) => device.id === usedDeviceId)

  const office = useRef<HTMLDivElement>(null)
  const placeTool = (toolId: string) => game.run({ type: 'placeTool', toolId })
  const packTool = (toolId: string) => game.run({ type: 'packTool', toolId })

  const layCable = (cableId: string, placed: PlugSpots): void =>
    setSpots((current) => ({
      ...current,
      [view.currentRoomId]: { ...current[view.currentRoomId], [cableId]: placed },
    }))

  const carry = useCarry({
    scene: office,
    roomId: view.currentRoomId,
    onLayDown: layCable,
    onPlace: placeTool,
    onPack: packTool,
  })

  const turnOff = (device: VisibleDevice, type: 'shutDown' | 'restart'): void =>
    power.close(device, type, () => game.run({ type, deviceId: device.id }))

  /** On a computer in use, the power button only asks the system to shut down. */
  const pressPower = (device: VisibleDevice): void => {
    const phase = power.phaseOf(device)

    if (!device.desktop || phase === 'dark' || phase === 'starting') {
      void game.run({ type: 'pressPower', deviceId: device.id })
      return
    }

    if (!phase) {
      turnOff(device, 'shutDown')
    }

    playButton()
  }

  /** The same picture on the monitor in the room and on the one in front of the player. */
  const renderScreen = (device: VisibleDevice, live: boolean): ReactNode => {
    if (!device.desktop) {
      return null
    }

    const phase = power.phaseOf(device)

    if (phase) {
      return <PowerScreen phase={phase} />
    }

    const { id: deviceId } = device
    const key = screenKey(device)
    return (
      <Desktop
        shown={device.desktop}
        state={desktops[key] ?? newDesktop}
        live={live}
        t={t}
        onChange={(change) =>
          setDesktops((current) => ({ ...current, [key]: change(current[key] ?? newDesktop) }))
        }
        onRun={(input) => void game.run({ type: 'runTerminal', deviceId, input })}
        onConfigure={(input) => game.run({ type: 'configureNetwork', deviceId, ...input })}
        onShutDown={() => turnOff(device, 'shutDown')}
        onRestart={() => turnOff(device, 'restart')}
      />
    )
  }

  const isGood = game.notice === 'solved' || game.notice === 'repaired'

  return (
    <main className="game">
      <TicketDrawer
        text={text}
        open={ticketOpen}
        closed={closed}
        t={t}
        onToggle={() => setTicketOpen(!ticketOpen)}
        onCloseTicket={() => void game.closeTicket()}
        onLeave={onLeave}
      />
      <div className="office" ref={office}>
        <nav aria-label={t.rooms}>
          {view.rooms.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-current={id === view.currentRoomId ? 'location' : undefined}
              onClick={() => {
                power.completeAll()
                void game.run({ type: 'move', roomId: id })
              }}
            >
              {text.rooms[id]}
            </button>
          ))}
        </nav>
        <ToolBag
          tools={view.tools}
          currentRoomId={view.currentRoomId}
          roomNames={text.rooms}
          t={t}
          carry={carry}
          onPlace={(toolId) => void placeTool(toolId)}
          onPack={(toolId) => void packTool(toolId)}
        />
        <CarriedTool carried={carry.carried} />
        {/* While a computer is in use, messages appear on it instead. */}
        <p role="status" className={isGood ? 'toast good' : 'toast'}>
          {!used && game.notice && t.notices[game.notice]}
        </p>
        <RoomView
          key={view.currentRoomId}
          view={view}
          t={t}
          spots={spots[view.currentRoomId] ?? {}}
          carry={carry}
          renderScreen={(device) => renderScreen(device, false)}
          onPlace={layCable}
          onCommands={(commands) => game.run(...commands)}
          onPressPower={pressPower}
          onUseDevice={(deviceId, position) => {
            setOrigin(position)
            game.dismissNotice()
            setUsedDeviceId(deviceId)
          }}
        />
        <div className="help">
          <Technician
            key={view.currentRoomId}
            devices={view.devices}
            open={help === 'technician'}
            t={t}
            onToggle={() => setHelp(help === 'technician' ? null : 'technician')}
            onOrder={(order) => {
              setHelp(null)
              void game.run(order)
            }}
          />
          <Hint
            text={text.hint}
            open={help === 'hint'}
            t={t}
            onToggle={() => setHelp(help === 'hint' ? null : 'hint')}
          />
        </div>
        {used && (
          <Monitor
            label={used.label}
            origin={origin}
            standby={!used.desktop}
            notice={game.notice}
            t={t}
            onLeave={() => setUsedDeviceId(null)}
          >
            {used.desktop ? renderScreen(used, true) : <p className="no-signal">{t.noSignal}</p>}
          </Monitor>
        )}
      </div>
    </main>
  )
}
