import { locales, type Locale, type Ticket } from '@netfixr/content'
import type { GameSession, VisibleState } from '@netfixr/engine'
import { useEffect, useRef, useState } from 'react'
import { GameScreen } from './game/GameScreen.tsx'
import { messages } from './i18n/messages.ts'
import type { OpenSession } from './sessions/open-session.ts'
import { TicketList, type TicketStatus } from './tickets/TicketList.tsx'

interface Props {
  readonly tickets: readonly Ticket[]
  readonly openSession: OpenSession
  readonly initialLocale: Locale
}

/** The opened ticket. `null` is the list of tickets. */
type Page =
  | { readonly type: 'loading' | 'failed'; readonly ticket: Ticket }
  | {
      readonly type: 'game'
      readonly ticket: Ticket
      readonly session: GameSession
      readonly view: VisibleState
    }
  | null

const languageNames: Readonly<Record<Locale, string>> = { en: 'English', hu: 'Magyar' }

export const App = ({ tickets, openSession, initialLocale }: Props) => {
  const [locale, setLocale] = useState(initialLocale)
  const [page, setPage] = useState<Page>(null)
  /** Unfinished games by scenario, so that the player can return to them. */
  const [sessions, setSessions] = useState<ReadonlyMap<string, GameSession>>(new Map())
  const [solved, setSolved] = useState<ReadonlySet<string>>(new Set())
  /** An answer that arrives after the player has gone elsewhere is ignored. */
  const visit = useRef(0)
  const t = messages[locale]

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const show = (next: Page): void => {
    visit.current += 1
    setPage(next)
  }

  const open = async (ticket: Ticket, started: GameSession | undefined): Promise<void> => {
    const { id } = ticket.scenario
    show({ type: 'loading', ticket })
    const thisVisit = visit.current

    const load = async (): Promise<Page> => {
      try {
        const session = started ?? (await openSession(id))
        return { type: 'game', ticket, session, view: await session.view() }
      } catch {
        return { type: 'failed', ticket }
      }
    }

    const result = await load()

    if (thisVisit !== visit.current) {
      return
    }

    if (result?.type === 'game') {
      setSessions((current) => new Map(current).set(id, result.session))
    }

    show(result)
  }

  const resume = (ticket: Ticket): void => void open(ticket, sessions.get(ticket.scenario.id))

  const markSolved = (id: string): void => {
    setSolved((current) => new Set(current).add(id))
    setSessions((current) => new Map([...current].filter(([other]) => other !== id)))
  }

  const statusOf = ({ scenario }: Ticket): TicketStatus => {
    if (sessions.has(scenario.id)) {
      return 'started'
    }

    return solved.has(scenario.id) ? 'solved' : 'new'
  }

  return (
    <>
      <header className="top">
        <strong>NetFixr</strong>
        {page && (
          <button type="button" className="back" onClick={() => show(null)}>
            {t.tickets}
          </button>
        )}
        <label>
          {t.language}{' '}
          <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
            {locales.map((item) => (
              <option key={item} value={item}>
                {languageNames[item]}
              </option>
            ))}
          </select>
        </label>
      </header>
      {page === null && (
        <TicketList
          tickets={tickets}
          locale={locale}
          t={t}
          statusOf={statusOf}
          onOpen={resume}
          onRestart={(ticket) => void open(ticket, undefined)}
        />
      )}
      {page?.type === 'loading' && <p className="message">{t.loading}</p>}
      {page?.type === 'failed' && (
        <div className="message" role="alert">
          <p>{t.loadFailed}</p>
          <button type="button" onClick={() => resume(page.ticket)}>
            {t.retry}
          </button>
        </div>
      )}
      {page?.type === 'game' && (
        <GameScreen
          session={page.session}
          initialView={page.view}
          text={page.ticket.text[locale]}
          t={t}
          onSolved={() => markSolved(page.ticket.scenario.id)}
          onLeave={() => show(null)}
        />
      )}
    </>
  )
}
