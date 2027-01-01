import { idleScenario, office, type Locale, type Ticket } from '@netfixr/content'
import type { GameSession, VisibleState } from '@netfixr/engine'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { GameScreen } from './game/GameScreen.tsx'
import { messages } from './i18n/messages.ts'
import { correctPlace, currentEntry } from './navigation/places.ts'
import type { OpenSession } from './sessions/open-session.ts'
import { TicketProgram, type Opening, type TicketStatus } from './tickets/TicketProgram.tsx'
import { TopBar } from './ui/TopBar.tsx'

interface Props {
  readonly tickets: readonly Ticket[]
  readonly openSession: OpenSession
  readonly initialLocale: Locale
}

/** The office that the player is in. Every ticket has its own. */
interface Game {
  /** Differs for every game that is entered, also when it is the same one again. */
  readonly key: number
  /** Null before the first ticket is started. */
  readonly ticket: Ticket | null
  readonly session: GameSession
  readonly view: VisibleState
}

const { home, roomNames } = office

export const App = ({ tickets, openSession, initialLocale }: Props) => {
  const [locale, setLocale] = useState(initialLocale)
  /** Null until the first one has loaded. */
  const [game, setGame] = useState<Game | null>(null)
  const [failed, setFailed] = useState(false)
  /** The ticket that the player has asked for, until its game has loaded. */
  const [opening, setOpening] = useState<Opening | null>(null)
  /** By scenario, so that the player can return to them. */
  const [unfinished, setUnfinished] = useState<ReadonlyMap<string, GameSession>>(new Map())
  const [solved, setSolved] = useState<ReadonlySet<string>>(new Set())
  /** Only the answer to the last request counts. */
  const request = useRef(0)
  const t = messages[locale]

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const hasUnfinished = unfinished.size > 0

  // Games are not saved yet, so the browser asks before the player leaves them for good.
  useEffect(() => {
    if (!hasUnfinished) {
      return
    }

    const ask = (event: Event): void => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [hasUnfinished])

  /** Opens the office without a ticket, in which every visit begins. */
  const begin = async (): Promise<void> => {
    request.current += 1
    const key = request.current

    try {
      const session = await openSession(idleScenario.id)
      const view = await session.view()

      if (key === request.current) {
        // After a reload, the browser still knows where the player was, but the games are gone.
        correctPlace({ roomId: home.roomId })
        setGame({ key, ticket: null, session, view })
      }
    } catch {
      if (key === request.current) {
        setFailed(true)
      }
    }
  }

  const beginOnce = useEffectEvent(begin)

  useEffect(() => {
    void beginOnce()

    return () => {
      request.current += 1
    }
  }, [])

  /** Starts a new game, or goes on with one. The player stays at their own computer meanwhile. */
  const start = async (ticket: Ticket, started?: GameSession): Promise<void> => {
    const { id } = ticket.scenario
    request.current += 1
    const key = request.current
    setOpening({ ticketId: id, failed: false })

    try {
      const session = started ?? (await openSession(id))

      const { view } = started
        ? await started.dispatch({ type: 'move', roomId: home.roomId })
        : { view: await session.view() }

      if (key !== request.current) {
        return
      }

      setOpening(null)

      // Otherwise the player has gone elsewhere, and must not be torn away from there.
      if (currentEntry()?.computerId === home.computerId) {
        setUnfinished((current) => new Map(current).set(id, session))
        setGame({ key, ticket, session, view })
      }
    } catch {
      if (key === request.current) {
        setOpening({ ticketId: id, failed: true })
      }
    }
  }

  const markSolved = (id: string): void => {
    setSolved((current) => new Set(current).add(id))
    setUnfinished((current) => new Map([...current].filter(([other]) => other !== id)))
  }

  const statusOf = ({ scenario: { id } }: Ticket): TicketStatus => {
    if (unfinished.has(id)) {
      return game?.ticket?.scenario.id === id ? 'active' : 'started'
    }

    return solved.has(id) ? 'solved' : 'new'
  }

  const renderTop = (middle?: ReactNode): ReactNode => (
    <TopBar locale={locale} onLocale={setLocale}>
      {middle}
    </TopBar>
  )

  if (!game) {
    return (
      <>
        {renderTop()}
        {failed ? (
          <div className="message" role="alert">
            <p>{t.loadFailed}</p>
            <button
              type="button"
              onClick={() => {
                setFailed(false)
                void begin()
              }}
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <p className="message">{t.loading}</p>
        )}
      </>
    )
  }

  const { ticket } = game
  return (
    <GameScreen
      key={game.key}
      session={game.session}
      initialView={game.view}
      home={home}
      roomNames={roomNames[locale]}
      ticket={
        ticket && {
          id: ticket.scenario.id,
          roomId: ticket.roomId,
          text: ticket.text[locale],
          closed: !unfinished.has(ticket.scenario.id),
        }
      }
      t={t}
      renderTop={renderTop}
      renderTickets={(selection) => (
        <TicketProgram
          {...selection}
          tickets={tickets}
          locale={locale}
          roomNames={roomNames[locale]}
          t={t}
          opening={opening}
          statusOf={statusOf}
          onStart={(chosen) => void start(chosen, unfinished.get(chosen.scenario.id))}
          onRestart={(chosen) => void start(chosen)}
        />
      )}
      onSolved={markSolved}
    />
  )
}
