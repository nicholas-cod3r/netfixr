import type { Page, RouterInput, VisibleBrowser } from '@netfixr/engine'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { printerStatuses } from '../printer/printer-status.ts'
import { ErrorPage } from './ErrorPage.tsx'
import { RouterPage, type RouterEdit } from './RouterPage.tsx'

/** What the player has typed, but not sent yet. */
export interface BrowserState {
  /** Null when the address bar shows what is open. */
  readonly address: string | null
  readonly router: RouterEdit
  /** How many times a page has been opened, the same one included. */
  readonly loads: number
}

interface Props {
  /** Undefined until something is opened. */
  readonly shown: VisibleBrowser | undefined
  readonly state: BrowserState
  /** Gets what is typed. */
  readonly active: boolean
  /** For what the websites say: they are in the language of the game. */
  readonly t: Messages
  readonly onChange: (state: BrowserState) => void
  readonly onBrowse: (address: string) => void
  /** Resolves to whether the settings were accepted. */
  readonly onConfigureRouter: (input: RouterInput) => Promise<boolean>
}

/** A web browser, in which the devices of the office can be set up too. */
export const Browser = ({
  shown,
  state,
  active,
  t,
  onChange,
  onBrowse,
  onConfigureRouter,
}: Props) => {
  const field = useRef<HTMLInputElement>(null)
  const isEmpty = shown === undefined
  const typed = state.address ?? shown?.address ?? ''

  useEffect(() => {
    if (active && isEmpty) {
      field.current!.focus()
    }
  }, [active, isEmpty])

  const open = (address: string): void => {
    if (address.trim() !== '') {
      onChange({ address: null, router: {}, loads: state.loads + 1 })
      onBrowse(address)
    }
  }

  const draw = (page: Page): ReactNode => {
    switch (page.type) {
      case 'website':
        return (
          <div className="site website">
            <h3>{page.host}</h3>
            <p>{t.websiteLoaded}</p>
            <div className="placeholder website-content" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        )
      case 'search':
        return (
          <div className="site search-site">
            <h3>{t.searchResults(page.query)}</h3>
            {/* The game does not know what is on the internet, so only the shape of results shows. */}
            {[1, 2, 3].map((result) => (
              <div key={result} className="placeholder search-result" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            ))}
          </div>
        )
      case 'router':
        return (
          <RouterPage
            label={page.label}
            settings={page.settings}
            edit={state.router}
            onEdit={(router) => onChange({ ...state, router })}
            onSave={onConfigureRouter}
          />
        )
      case 'printer':
        return (
          <div className="site device-site">
            <header>
              <strong>Office Printer</strong>
              <span>{page.label}</span>
            </header>
            <section>
              <h3>Status</h3>
              <dl>
                <dt>Printer</dt>
                <dd className="good">Ready</dd>
                <dt>Network</dt>
                <dd>{printerStatuses[page.network.status]}</dd>
                <dt>IP address</dt>
                <dd>{page.network.ip}</dd>
                <dt>IP assignment</dt>
                <dd>{page.network.automatic ? 'Automatic (DHCP)' : 'Manual'}</dd>
                <dt>MAC address</dt>
                <dd>{page.network.mac}</dd>
              </dl>
              <p>The settings can be changed on the screen of the printer.</p>
            </section>
          </div>
        )
      case 'error':
        return <ErrorPage host={page.host} reason={page.reason} />
    }
  }

  return (
    <div className="browser">
      <form
        className="address-bar"
        onSubmit={(event) => {
          event.preventDefault()
          open(typed)
        }}
      >
        <button
          type="button"
          aria-label="Reload"
          title="Reload"
          disabled={isEmpty}
          onClick={() => open(shown!.address)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M 15.5 7 A 6.2 6.2 0 1 0 16.2 11 M 16 3 V 7.2 H 11.8" />
          </svg>
        </button>
        <input
          ref={field}
          aria-label="Address"
          placeholder="Search, or type a web address or an IP address"
          autoComplete="off"
          autoCapitalize="off"
          maxLength={200}
          spellCheck={false}
          value={typed}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onChange({ ...state, address: event.target.value })}
        />
      </form>
      {/* A new one for every load, so that nothing is left of the one before. */}
      <div key={state.loads} className="page">
        {shown && draw(shown.page)}
      </div>
    </div>
  )
}
