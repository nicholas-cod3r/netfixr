import type { Locale, Ticket } from '@netfixr/content'
import type { GameSession, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GameScreen } from './game/GameScreen.tsx'
import { messages } from './i18n/messages.ts'
import {
  correctPlace,
  currentEntry,
  enterGame,
  enterList,
  returnToList,
  useSteps,
  type Place,
} from './navigation/places.ts'
import type { OpenSession } from './sessions/open-session.ts'
import { TopBar } from './ui/TopBar.tsx'
import { TicketList, type TicketStatus } from './tickets/TicketList.tsx'

interface Props {
  readonly tickets: readonly Ticket[]
  readonly openSession: OpenSession
  readonly initialLocale: Locale
}

/** The opened ticket. `null` is the list of tickets. */
type Page =
  | { readonly type: 'loading'; readonly ticket: Ticket }
  | { readonly type: 'failed'; readonly ticket: Ticket; readonly retry: () => void }
  | {
      readonly type: 'game'
      readonly ticket: Ticket
      readonly session: GameSession
      readonly view: VisibleState
      readonly computerId: string | undefined
    }
  | null

interface UnfinishedGame {
  readonly ticket: Ticket
  readonly session: GameSession
}

export const App = ({ tickets, openSession, initialLocale }: Props) => {
  const [locale, setLocale] = useState(initialLocale)
  const [page, setPage] = useState<Page>(null)
  /** By scenario, so that the player can return to them. */
  const [unfinished, setUnfinished] = useState<ReadonlyMap<string, UnfinishedGame>>(new Map())
  const [solved, setSolved] = useState<ReadonlySet<string>>(new Set())
  /** An answer that arrives after the player has gone elsewhere is ignored. */
  const visit = useRef(0)
  const t = messages[locale]

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  // After a reload, the browser still knows where the player was, but the games are gone.
  useEffect(() => {
    const entry = currentEntry()

    if (entry) {
      history.replaceState(null, '')
      returnToList(entry)
    }
  }, [])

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

  const show = (next: Page): void => {
    visit.current += 1
    setPage(next)
  }

  /** Loads a new game, or one that was started before. */
  const load = async (
    ticket: Ticket,
    started?: GameSession,
    { roomId, computerId }: Place = {},
  ): Promise<void> => {
    const { id } = ticket.scenario
    show({ type: 'loading', ticket })
    const thisVisit = visit.current

    const enter = async (): Promise<NonNullable<Page>> => {
      try {
        const session = started ?? (await openSession(id))

        const view = roomId
          ? (await session.dispatch({ type: 'move', roomId })).view
          : await session.view()

        return { type: 'game', ticket, session, view, computerId }
      } catch {
        return {
          type: 'failed',
          ticket,
          retry: () => void load(ticket, started, { roomId, computerId }),
        }
      }
    }

    const result = await enter()

    if (thisVisit !== visit.current) {
      return
    }

    if (result.type === 'game') {
      const { session, view } = result
      setUnfinished((current) => new Map(current).set(id, { ticket, session }))
      correctPlace({ roomId: view.currentRoomId })
    }

    show(result)
  }

  const open = (ticket: Ticket, started?: GameSession): void => {
    enterGame(ticket.scenario.id)
    void load(ticket, started)
  }

  const leave = ({ scenario }: Ticket): void => {
    if (unfinished.has(scenario.id)) {
      enterList()
    } else {
      returnToList(currentEntry()!)
    }

    show(null)
  }

  useSteps((entry) => {
    // Within a game, the game itself follows the player.
    if (entry && page?.type === 'game' && page.ticket.scenario.id === entry.ticketId) {
      return
    }

    const game = entry && unfinished.get(entry.ticketId)

    if (game) {
      void load(game.ticket, game.session, entry)
      return
    }

    show(null)

    if (entry) {
      returnToList(entry)
    }
  })

  const markSolved = (id: string): void => {
    setSolved((current) => new Set(current).add(id))
    setUnfinished((current) => new Map([...current].filter(([other]) => other !== id)))
  }

  const statusOf = ({ scenario }: Ticket): TicketStatus => {
    if (unfinished.has(scenario.id)) {
      return 'started'
    }

    return solved.has(scenario.id) ? 'solved' : 'new'
  }

  const renderTop = (middle?: ReactNode): ReactNode => (
    <TopBar
      locale={locale}
      onLocale={setLocale}
      onTickets={page ? () => leave(page.ticket) : undefined}
    >
      {middle}
    </TopBar>
  )

  return (
    <>
      {page?.type !== 'game' && renderTop()}
      {page === null && (
        <TicketList
          tickets={tickets}
          locale={locale}
          t={t}
          statusOf={statusOf}
          onOpen={(ticket) => open(ticket, unfinished.get(ticket.scenario.id)?.session)}
          onRestart={(ticket) => open(ticket)}
        />
      )}
      {page?.type === 'loading' && <p className="message">{t.loading}</p>}
      {page?.type === 'failed' && (
        <div className="message" role="alert">
          <p>{t.loadFailed}</p>
          <button type="button" onClick={page.retry}>
            {t.retry}
          </button>
        </div>
      )}
      {page?.type === 'game' && (
        <GameScreen
          ticketId={page.ticket.scenario.id}
          session={page.session}
          initialView={page.view}
          initialComputerId={page.computerId}
          text={page.ticket.text[locale]}
          t={t}
          renderTop={renderTop}
          onSolved={() => markSolved(page.ticket.scenario.id)}
          onLeave={() => leave(page.ticket)}
        />
      )}
    </>
  )
}
