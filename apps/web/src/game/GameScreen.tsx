import type { TicketText } from '@netfixr/content'
import type {
  DeviceKind,
  GameSession,
  HintLevel,
  OperatingSystem,
  VisibleDevice,
  VisibleState,
} from '@netfixr/engine'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { PlugSpots } from '../cabling/cabling.ts'
import { RouterScreen } from '../browser/RouterScreen.tsx'
import { BootMenu } from '../desktop/BootMenu.tsx'
import {
  newDesktop,
  newHomeDesktop,
  type DesktopChange,
  type DesktopState,
} from '../desktop/desktop-state.ts'
import { LaptopDeck } from '../desktop/LaptopDeck.tsx'
import { Monitor } from '../desktop/Monitor.tsx'
import { PowerScreen } from '../desktop/PowerScreen.tsx'
import { systems } from '../desktop/systems.ts'
import { screenKey, usePower } from '../desktop/use-power.ts'
import type { Messages } from '../i18n/messages.ts'
import { enterRoom, sitDown, standUp, useSteps } from '../navigation/places.ts'
import type { Point } from '../office/layout.ts'
import { PrinterPanel } from '../printer/PrinterPanel.tsx'
import { usePrinting } from '../printer/use-printing.ts'
import { RoomView } from '../office/RoomView.tsx'
import { ToolShelf } from '../office/ToolShelf.tsx'
import { createRoomSounds } from '../sound/room-sounds.ts'
import { playSignal } from '../sound/signal-sounds.ts'
import { playButton } from '../sound/switch-sounds.ts'
import { CarriedTool } from '../tools/CarriedTool.tsx'
import { ToolBag } from '../tools/ToolBag.tsx'
import { TOOL_BAG_ID, useCarry } from '../tools/use-carry.ts'
import { TicketDrawer } from '../tickets/TicketDrawer.tsx'
import type { TicketSelection } from '../tickets/TicketProgram.tsx'
import { HomeIcon } from '../ui/HomeIcon.tsx'
import { usePressOutside } from '../ui/use-press-outside.ts'
import { AllHints } from './AllHints.tsx'
import { Hint } from './Hint.tsx'
import { NoticeText } from './NoticeText.tsx'
import { Technician } from './Technician.tsx'
import { useGame } from './use-game.ts'

const monitorKinds: Readonly<Partial<Record<DeviceKind, 'laptop' | 'panel'>>> = {
  laptop: 'laptop',
  printer: 'panel',
}

/** How long the player sees the room before the first tip opens, in milliseconds. */
const WELCOME_DELAY = 600

interface ActiveTicket {
  readonly id: string
  /** Where the user is who needs help. */
  readonly roomId: string
  readonly text: TicketText
  /** It has been solved. */
  readonly closed: boolean
}

/** The tip for the player, and what there is still to tell about the same. */
const findHint = (
  ticket: ActiveTicket | null,
  hint: VisibleState['hint'],
  t: Messages,
): { readonly texts: readonly string[]; readonly next?: string | undefined } => {
  if (!ticket || ticket.closed) {
    return { texts: [ticket ? t.closedHint : t.welcome] }
  }

  // Nothing until the player asks.
  if (!hint) {
    return { texts: [] }
  }

  const levels = ticket.text.hints[hint.stepId]!
  return { texts: levels.slice(0, hint.level), next: levels[hint.level] }
}

interface Props {
  readonly session: GameSession
  readonly initialView: VisibleState
  /** The player's own room, and the computer there that has the tickets. */
  readonly home: { readonly roomId: string; readonly computerId: string }
  readonly roomNames: Readonly<Record<string, string>>
  /** The player has started it at their own computer, and still sits there. Null before the first one. */
  readonly ticket: ActiveTicket | null
  readonly t: Messages
  /** Draws the bar above the page with something in its middle. */
  readonly renderTop: (middle: ReactNode) => ReactNode
  /** Draws the ticket system. */
  readonly renderTickets: (selection: TicketSelection) => ReactNode
  readonly onSolved: (ticketId: string) => void
}

export const GameScreen = ({
  session,
  initialView,
  home,
  roomNames,
  ticket,
  t,
  renderTop,
  renderTickets,
  onSolved,
}: Props) => {
  const [sounds] = useState(createRoomSounds)
  useEffect(() => sounds.stop, [sounds])

  const power = usePower()
  const printing = usePrinting()

  const game = useGame(
    session,
    initialView,
    (command, before, after) => {
      sounds.play(command, before, after)
      power.watch(command, before, after)
    },
    ({ type }) => {
      if (type === 'plugCable') {
        playSignal('mistake')
      } else if (type === 'pressPower') {
        // It can be pressed all the same.
        playButton()
      }
    },
    printing.watch,
  )

  /**
   * The computer that the player is sitting at, by room. It waits while the player is in another room.
   */
  const [usedIds, setUsedIds] = useState<Readonly<Record<string, string | undefined>>>({
    [home.roomId]: ticket ? home.computerId : undefined,
  })

  /** Where the clicked monitor is on the page, from which the large one grows. */
  const [origin, setOrigin] = useState<Point | null>(null)

  /** By screen, so that everything is found as it was left, but nothing outlives a restart. */
  const [desktops, setDesktops] = useState<Readonly<Record<string, DesktopState>>>({})

  const [homeDesktop] = useState(() => newHomeDesktop(ticket && ticket.id))

  const desktopOf = ({ id }: VisibleDevice, saved: DesktopState | undefined): DesktopState =>
    saved ?? (id === home.computerId ? homeDesktop : newDesktop)

  /** What is selected in the boot menu, by screen, as it is seen on the computer in the room too. */
  const [selections, setSelections] = useState<Readonly<Record<string, OperatingSystem>>>({})

  /** By room and cable. Kept here, so that loose cables are found where they were left. */
  const [spots, setSpots] = useState<Readonly<Record<string, Readonly<Record<string, PlugSpots>>>>>(
    {},
  )

  const [ticketOpen, setTicketOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  /** They open in the same place, so only one at a time. */
  const [help, setHelp] = useState<'hint' | 'technician' | null>(null)
  /** Only during development: the card shows all the tips of the ticket. */
  const [allHints, setAllHints] = useState(false)
  const isBeginning = ticket === null

  /** The player who has already sat down somewhere has found out what to do. */
  const welcome = useEffectEvent(() => {
    if (!used) {
      setHelp((current) => current ?? 'hint')
    }
  })

  // Not at once, so that the player can see where it comes from.
  useEffect(() => {
    if (!isBeginning) {
      return
    }

    const timer = setTimeout(welcome, WELCOME_DELAY)
    return () => clearTimeout(timer)
  }, [isBeginning])

  usePressOutside(help !== null, '.help', () => setHelp(null))
  usePressOutside(game.notice !== null, '.monitor-notice', game.dismissNotice)

  // The toolbox closes the drawer itself. Otherwise it would open again at once. Neither does it close when
  // the player takes hold of a tool in the room, because it would have to open again for it.
  usePressOutside(toolsOpen, `[data-drawer="${TOOL_BAG_ID}"], .tool-case, [data-tool]`, () =>
    setToolsOpen(false),
  )

  const { view } = game
  const used = view.devices.find(({ id }) => id === usedIds[view.currentRoomId])

  const setUsed = (roomId: string, computerId: string | undefined): void =>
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

  /** With a step that the back button takes back. */
  const walkTo = async (roomId: string): Promise<void> => {
    if (roomId !== destination.current) {
      enterRoom({ roomId, computerId: usedIds[roomId] })
      await goTo(roomId)
    }
  }

  /** The player claims that the ticket is solved. `leave` leads to the next one, unless that is here. */
  const finish = async (leave?: () => Promise<void>): Promise<void> => {
    if (await game.check()) {
      playSignal('success')
      setTicketOpen(false)
      // Without a ticket there is nothing to finish.
      onSolved(ticket!.id)
      await leave?.()
      game.announce('solved')
    }
  }

  useSteps(({ roomId, computerId }) => {
    setUsed(roomId, computerId)
    void goTo(roomId)
  })

  const hint = findHint(ticket, view.hint, t)
  const listed = allHints ? ticket : null

  const askHint = (level: HintLevel) => game.run({ type: 'askHint', level })

  /** During a ticket the game decides what to tell, so the card opens only when that has arrived. */
  const toggleHint = async (): Promise<void> => {
    setHelp(null)

    if (help !== 'hint' && (!ticket || ticket.closed || (await askHint(1)))) {
      setAllHints(false)
      setHelp((current) => current ?? 'hint')
    }
  }

  /** Makes checking the texts easier. The game is not asked, so it does not count as a tip. */
  const toggleAllHints = (): void => {
    setHelp(help === 'hint' && allHints ? null : 'hint')
    setAllHints(true)
  }

  /** What had the focus before the monitor took it. */
  const opener = useRef<HTMLElement | null>(null)
  const usedId = used?.id

  useEffect(() => {
    if (usedId === undefined) {
      opener.current?.focus()
    }
  }, [usedId])

  const office = useRef<HTMLDivElement>(null)

  /** Nobody sits at a laptop any more that is carried away, also when it comes back later. */
  const moveTool = (type: 'placeTool' | 'packTool', toolId: string): Promise<boolean> => {
    power.completeAll()

    setUsedIds((current) =>
      Object.fromEntries(Object.entries(current).filter(([, usedId]) => usedId !== toolId)),
    )

    return game.run({ type, toolId })
  }

  const placeTool = (toolId: string) => moveTool('placeTool', toolId)
  const packTool = (toolId: string) => moveTool('packTool', toolId)

  const layCable = (cableId: string, placed: PlugSpots): void =>
    setSpots((current) => ({
      ...current,
      [view.currentRoomId]: { ...current[view.currentRoomId], [cableId]: placed },
    }))

  const isHome = view.currentRoomId === home.roomId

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

    const isUp = phase === undefined || phase === 'shutDown' || phase === 'restart'

    if (!(device.desktop ?? device.panel) || !isUp) {
      void game.run({ type: 'pressPower', deviceId: device.id })
      return
    }

    if (!phase) {
      turnOff(device, 'shutDown')
    }

    playButton()
  }

  const changeDesktop = (key: string, device: VisibleDevice, change: DesktopChange): void =>
    setDesktops((current) => ({ ...current, [key]: change(desktopOf(device, current[key])) }))

  const renderTicketProgram = (key: string, device: VisibleDevice) => ({
    title: t.tickets,
    content: renderTickets({
      selectedId: desktopOf(device, desktops[key]).ticketId,
      onSelect: (ticketId) => changeDesktop(key, device, (state) => ({ ...state, ticketId })),
      onDone: () => void finish(),
    }),
  })

  /** The same picture on the monitor in the room and on the one in front of the player. */
  const renderScreen = (device: VisibleDevice, live: boolean): ReactNode => {
    if (!device.desktop) {
      return null
    }

    const { system, otherSystem } = device.desktop
    const { Desktop, Icon } = systems[system]
    const phase = power.phaseOf(device)
    const key = screenKey(device)

    if (phase === 'menu') {
      return (
        <BootMenu
          preset={system}
          other={otherSystem!}
          selected={selections[key] ?? system}
          secondsLeft={power.secondsLeft(device)}
          live={live}
          onSelect={(selected) => setSelections((current) => ({ ...current, [key]: selected }))}
          onChoose={(chosen) => {
            if (chosen === system) {
              power.leaveMenu(device)
            } else {
              void game.run({ type: 'startSystem', deviceId: device.id, system: chosen })
            }
          }}
        />
      )
    }

    if (phase) {
      return <PowerScreen system={system} icon={<Icon />} phase={phase} />
    }

    const { id: deviceId } = device
    return (
      <Desktop
        shown={device.desktop}
        state={desktopOf(device, desktops[key])}
        live={live}
        t={t}
        tickets={deviceId === home.computerId ? renderTicketProgram(key, device) : undefined}
        onChange={(change) => changeDesktop(key, device, change)}
        onRun={(input) => void game.run({ type: 'runTerminal', deviceId, input })}
        onInterrupt={() => void game.run({ type: 'interrupt', deviceId })}
        onConfigure={(input) => game.run({ type: 'configureNetwork', deviceId, ...input })}
        onConfigurePrinter={(address) => game.run({ type: 'configurePrinter', deviceId, address })}
        onRemovePrinter={() => void game.run({ type: 'removePrinter', deviceId })}
        onPrintTestPage={() => void game.run({ type: 'printTestPage', deviceId })}
        onBrowse={(address) => void game.run({ type: 'browse', deviceId, address })}
        onConfigureRouter={(input) => game.run({ type: 'configureRouter', deviceId, ...input })}
        onSaveFile={(text) => game.run({ type: 'saveFile', deviceId, text })}
        onCloseEditor={() => void game.run({ type: 'closeEditor', deviceId })}
        onShutDown={() => turnOff(device, 'shutDown')}
        onRestart={() => turnOff(device, 'restart')}
      />
    )
  }

  const startUsing = (deviceId: string, position: Point): void => {
    setOrigin(position)
    setToolsOpen(false)
    game.dismissNotice()
    opener.current = document.activeElement as HTMLElement
    setUsed(view.currentRoomId, deviceId)
    sitDown({ roomId: view.currentRoomId, computerId: deviceId })
  }

  /** The page of a router opens only if the router is running. */
  const openRouter = async ({ id, label }: VisibleDevice, position: Point): Promise<void> => {
    if (await game.run({ type: 'browse', deviceId: id, address: label })) {
      startUsing(id, position)
    }
  }

  /** What the device in front of the player shows. */
  const renderUsed = (device: VisibleDevice): ReactNode => {
    if (device.routerPage) {
      return (
        <RouterScreen
          label={device.label}
          settings={device.routerPage}
          onSave={(input) => game.run({ type: 'configureRouter', deviceId: device.id, ...input })}
        />
      )
    }

    if (device.panel) {
      const phase = power.phaseOf(device)

      return phase && phase !== 'menu' ? (
        <PowerScreen system="printer" phase={phase} />
      ) : (
        <PrinterPanel
          network={device.panel.network}
          isPrinting={printing.isPrinting(device)}
          onConfigure={(input) =>
            game.run({ type: 'configureNetwork', deviceId: device.id, ...input })
          }
        />
      )
    }

    // The screen of a printer or a laptop that is off stays dark.
    return device.desktop
      ? renderScreen(device, true)
      : device.kind === 'workstation' && <p className="no-signal">{t.noSignal}</p>
  }

  return (
    <>
      {renderTop(
        <nav aria-label={t.rooms}>
          {view.rooms.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-current={id === view.currentRoomId ? 'location' : undefined}
              {...(id === home.roomId
                ? { 'aria-label': roomNames[id], title: roomNames[id], className: 'home' }
                : {})}
              onClick={() => void walkTo(id)}
            >
              {id === home.roomId ? <HomeIcon /> : roomNames[id]}
            </button>
          ))}
        </nav>,
      )}
      <main className="game">
        {/* Nothing behind the monitor can be used. */}
        <div className="behind" inert={used !== undefined}>
          {ticket && (
            <TicketDrawer
              text={ticket.text}
              place={roomNames[ticket.roomId]!}
              open={ticketOpen}
              closed={ticket.closed}
              t={t}
              onToggle={() => setTicketOpen(!ticketOpen)}
              onDone={() => void finish(() => walkTo(home.roomId))}
              onGoHome={isHome ? undefined : () => void walkTo(home.roomId)}
            />
          )}
          <div className="office" ref={office}>
            <ToolBag
              tools={view.tools}
              currentRoomId={view.currentRoomId}
              roomNames={roomNames}
              t={t}
              carry={carry}
              open={toolsOpen}
              onToggle={() => setToolsOpen(!toolsOpen)}
              onPlace={(toolId) => void placeTool(toolId)}
              onPack={(toolId) => void packTool(toolId)}
            />
            <CarriedTool carried={carry.carried} />
            {/* While a computer is in use, messages appear on it instead. */}
            <p role="status" className="toast">
              {!used && game.notice && <NoticeText key={game.notice} notice={game.notice} t={t} />}
            </p>
            <RoomView
              key={view.currentRoomId}
              view={view}
              t={t}
              spots={spots[view.currentRoomId] ?? {}}
              carry={carry}
              refusedPort={game.refusedPort}
              furniture={
                isHome && (
                  <ToolShelf t={t} open={toolsOpen} onToggle={() => setToolsOpen(!toolsOpen)} />
                )
              }
              renderScreen={(device) => renderScreen(device, false)}
              phaseOf={power.phaseOf}
              isPrinting={printing.isPrinting}
              onPlace={layCable}
              onCommands={(commands) => game.run(...commands)}
              onPressPower={pressPower}
              onUseDevice={(deviceId, position) => {
                const device = view.devices.find(({ id }) => id === deviceId)!

                if (device.kind === 'router') {
                  void openRouter(device, position)
                } else {
                  startUsing(deviceId, position)
                }
              }}
            />
          </div>
        </div>
        {used && (
          <Monitor
            key={used.id}
            label={used.label}
            origin={origin}
            kind={monitorKinds[used.kind] ?? 'monitor'}
            deck={<LaptopDeck device={used} t={t} onPressPower={() => pressPower(used)} />}
            standby={!used.desktop && !used.panel && !used.routerPage}
            notice={game.notice}
            t={t}
            onLeave={() => {
              setUsed(view.currentRoomId, undefined)
              standUp(view.currentRoomId)
            }}
          >
            {renderUsed(used)}
          </Monitor>
        )}
        <div className="help">
          {/* Called to the room, not to a computer. */}
          {!used && (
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
          )}
          <Hint
            title={listed ? listed.id : t.openHint}
            open={help === 'hint'}
            t={t}
            onToggle={(click) => {
              if (import.meta.env.DEV && ticket && click?.shiftKey) {
                toggleAllHints()
              } else {
                void toggleHint()
              }
            }}
            next={listed ? undefined : hint.next}
            onMore={() => askHint(2)}
          >
            {listed ? (
              <AllHints hints={listed.text.hints} />
            ) : (
              hint.texts.map((text) => <p key={text}>{text}</p>)
            )}
          </Hint>
        </div>
      </main>
    </>
  )
}
