import { tickets } from '@netfixr/content'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { pickLocale } from './i18n/messages.ts'
import { openLocalSession, openRemoteSession } from './sessions/open-session.ts'
import './styles.css'

// The only place that knows where the engine runs: `?session=remote` plays on the server.
const remote = new URLSearchParams(location.search).get('session') === 'remote'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      ticket={tickets[0]!}
      openSession={remote ? openRemoteSession : openLocalSession}
      initialLocale={pickLocale(navigator.languages)}
    />
  </StrictMode>,
)
