import { locales, type Locale, type Ticket } from '@netfixr/content'
import type { GameSession, VisibleState } from '@netfixr/engine'
import { useEffect, useState } from 'react'
import { GameScreen } from './game/GameScreen.tsx'
import { messages } from './i18n/messages.ts'
import type { OpenSession } from './sessions/open-session.ts'

interface Props {
  readonly ticket: Ticket
  readonly openSession: OpenSession
  readonly initialLocale: Locale
}

type Loaded = { readonly session: GameSession; readonly view: VisibleState } | 'failed' | null

const languageNames: Readonly<Record<Locale, string>> = { en: 'English', hu: 'Magyar' }

export const App = ({ ticket, openSession, initialLocale }: Props) => {
  const [locale, setLocale] = useState(initialLocale)
  const [loaded, setLoaded] = useState<Loaded>(null)
  const [attempt, setAttempt] = useState(0)
  const t = messages[locale]

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    let current = true

    const finish = (value: Loaded): void => {
      if (current) {
        setLoaded(value)
      }
    }

    openSession(ticket.scenario.id)
      .then(async (session) => finish({ session, view: await session.view() }))
      .catch(() => finish('failed'))

    return () => {
      current = false
    }
  }, [ticket, openSession, attempt])

  return (
    <>
      <header className="top">
        <strong>NetFixr</strong>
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
      {loaded === null && <p className="message">{t.loading}</p>}
      {loaded === 'failed' && (
        <div className="message" role="alert">
          <p>{t.loadFailed}</p>
          <button
            type="button"
            onClick={() => {
              setLoaded(null)
              setAttempt(attempt + 1)
            }}
          >
            {t.retry}
          </button>
        </div>
      )}
      {loaded !== null && loaded !== 'failed' && (
        <GameScreen
          session={loaded.session}
          initialView={loaded.view}
          text={ticket.text[locale]}
          t={t}
        />
      )}
    </>
  )
}
