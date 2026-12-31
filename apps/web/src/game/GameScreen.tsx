import type { TicketText } from '@netfixr/content'
import type { GameSession, VisibleDevice, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PlugSpots } from '../cabling/cabling.ts'
import { newDesktop, type DesktopState } from '../desktop/desktop-state.ts'
import { Monitor } from '../desktop/Monitor.tsx'
import { PowerScreen } from '../desktop/PowerScreen.tsx'
import { systems } from '../desktop/systems.ts'
import { screenKey, usePower } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import { enterRoom, sitDown, standUp, useSteps } from '../navigation/places.ts'
import type { Point } from '../office/layout.ts'
import { PrinterPanel } from '../printer/PrinterPanel.tsx'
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
  readonly ticketId: string
  readonly session: GameSession
  readonly initialView: VisibleState
  /** The one that the player is sitting at in the first room. */
  readonly initialComputerId: string | undefined
  readonly text: TicketText
  readonly t: Messages
  /** Draws the bar above the page with something in its middle. */
  readonly renderTop: (middle: ReactNode) => ReactNode
  readonly onSolved: () => void
  /** Back to the list of tickets. */
  readonly onLeave: () => void
}

export const GameScreen = ({
  ticketId,
  session,
  initialView,
  initialComputerId,
  text,
  t,
  renderTop,
  onSolved,
  onLeave,
}: Props) => {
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

  /**
   * The computer that the player is sitting at, by room. It waits while the player is in another room.
   */
  const [usedIds, setUsedIds] = useState<Readonly<Record<string, string | undefined>>>({
    [initialView.currentRoomId]: initialComputerId,
  })

  /** Where the clicked monitor is on the page, from which the large one grows. */
  const [origin, setOrigin] = useState<Point | null>(null)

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
  const used = view.devices.find(({ id }) => id === usedIds[view.currentRoomId])

  const use = (roomId: string, computerId: string | undefined): void =>
    setUsedIds((current) => ({ ...current, [roomId]: computerId }))

  /** Where the player is going. A slow answer from the server may still show the room before. */
  const destination = useRef(initialView.currentRoomId)

  const goTo = async (roomId: string): Promise<void> => {
    const { current: start } = destination

    if (roomId === start) {
      return
    }

    destination.current = roomId
    power.completeAll()
    setOrigin(null)

    if (!(await game.run({ type: 'move', roomId }))) {
      destination.current = start
    }
  }

  useSteps((entry) => {
    // Otherwise the player is leaving this game.
    if (entry?.ticketId === ticketId && entry.roomId) {
      use(entry.roomId, entry.computerId)
      void goTo(entry.roomId)
    }
  })

  /** What had the focus before the monitor took it. */
  const opener = useRef<HTMLElement | null>(null)
  const usedId = used?.id

  useEffect(() => {
    if (usedId === undefined) {
      opener.current?.focus()
    }
  }, [usedId])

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

  /** On a computer or a printer in use, the power button only asks the system to shut down. */
  const pressPower = (device: VisibleDevice): void => {
    const phase = power.phaseOf(device)

    if (!(device.desktop ?? device.panel) || phase === 'dark' || phase === 'starting') {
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

    const { system } = device.desktop
    const { Desktop, Icon } = systems[system]
    const phase = power.phaseOf(device)

    if (phase) {
      return <PowerScreen system={system} icon={<Icon />} phase={phase} />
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
        onBrowse={(address) => void game.run({ type: 'browse', deviceId, address })}
        onConfigureRouter={(input) => game.run({ type: 'configureRouter', deviceId, ...input })}
        onSaveFile={(text) => game.run({ type: 'saveFile', deviceId, text })}
        onCloseEditor={() => void game.run({ type: 'closeEditor', deviceId })}
        onShutDown={() => turnOff(device, 'shutDown')}
        onRestart={() => turnOff(device, 'restart')}
      />
    )
  }

  /** What the device in front of the player shows. */
  const renderUsed = (device: VisibleDevice): ReactNode => {
    if (device.panel) {
      const phase = power.phaseOf(device)

      return phase ? (
        <PowerScreen system="printer" phase={phase} />
      ) : (
        <PrinterPanel
          network={device.panel.network}
          onConfigure={(input) =>
            game.run({ type: 'configureNetwork', deviceId: device.id, ...input })
          }
        />
      )
    }

    // The screen of a printer without power stays dark.
    return device.desktop
      ? renderScreen(device, true)
      : device.kind === 'workstation' && <p className="no-signal">{t.noSignal}</p>
  }

  const isGood = game.notice === 'solved' || game.notice === 'repaired'

  return (
    <>
      {renderTop(
        <nav aria-label={t.rooms}>
          {view.rooms.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-current={id === view.currentRoomId ? 'location' : undefined}
              onClick={() => {
                if (id !== destination.current) {
                  enterRoom({ roomId: id, computerId: usedIds[id] })
                  void goTo(id)
                }
              }}
            >
              {text.rooms[id]}
            </button>
          ))}
        </nav>,
      )}
      <main className="game">
        {/* Nothing behind the monitor can be used. */}
        <div className="behind" inert={used !== undefined}>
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
              phaseOf={power.phaseOf}
              onPlace={layCable}
              onCommands={(commands) => game.run(...commands)}
              onPressPower={pressPower}
              onUseDevice={(deviceId, position) => {
                setOrigin(position)
                game.dismissNotice()
                opener.current = document.activeElement as HTMLElement
                use(view.currentRoomId, deviceId)
                sitDown({ roomId: view.currentRoomId, computerId: deviceId })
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
          </div>
        </div>
        {used && (
          <Monitor
            key={used.id}
            label={used.label}
            origin={origin}
            kind={used.kind === 'printer' ? 'panel' : 'monitor'}
            standby={!used.desktop && !used.panel}
            notice={game.notice}
            t={t}
            onLeave={() => {
              use(view.currentRoomId, undefined)
              standUp()
            }}
          >
            {renderUsed(used)}
          </Monitor>
        )}
      </main>
    </>
  )
}
