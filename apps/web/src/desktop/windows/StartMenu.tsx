import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { show, showSettings, type DesktopChange, type Program } from '../desktop-state.ts'
import { PowerIcon, ProgramIcon } from '../programs.tsx'

interface Entry {
  readonly program: Program
  readonly title: string
  readonly kind: 'App' | 'System settings'
  /** What else it can be found by. */
  readonly keywords: string
  readonly open: DesktopChange
}

const ownEntries: readonly Entry[] = [
  {
    program: 'settings',
    title: 'Settings',
    kind: 'App',
    keywords: 'control panel options',
    open: showSettings('network'),
  },
  {
    program: 'browser',
    title: 'Web Browser',
    kind: 'App',
    keywords: 'internet www website http chrome edge firefox router',
    open: show('browser'),
  },
  {
    program: 'terminal',
    title: 'Command Prompt',
    kind: 'App',
    keywords: 'cmd.exe command line terminal console',
    open: show('terminal'),
  },
  {
    program: 'settings',
    title: 'Network & internet settings',
    kind: 'System settings',
    keywords: 'network connections status',
    open: showSettings('network'),
  },
  {
    program: 'settings',
    title: 'Ethernet settings',
    kind: 'System settings',
    keywords:
      'ip address ipv4 subnet mask default gateway static automatic dhcp network adapter dns server',
    open: showSettings('ethernet'),
  },
  {
    program: 'settings',
    title: 'Printers & scanners settings',
    kind: 'System settings',
    keywords: 'bluetooth devices add a printer printing print queue test page',
    open: showSettings('printers'),
  },
]

const search = (entries: readonly Entry[], query: string): readonly Entry[] =>
  entries.filter(({ title, keywords }) =>
    `${title} ${keywords}`.toLowerCase().includes(query.trim().toLowerCase()),
  )

interface Props {
  /** What the ticket system is called, if the computer has it. */
  readonly ticketsTitle: string | undefined
  readonly onOpen: (change: DesktopChange) => void
  readonly onShutDown: () => void
  readonly onRestart: () => void
}

/** Programs to click, and a search that also finds the settings. */
export const StartMenu = ({ ticketsTitle, onOpen, onShutDown, onRestart }: Props) => {
  const [query, setQuery] = useState('')
  const [powerOpen, setPowerOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const isSearching = query.trim() !== ''

  const entries: readonly Entry[] = ticketsTitle
    ? [
        {
          program: 'tickets',
          title: ticketsTitle,
          kind: 'App',
          keywords: 'tickets help desk',
          open: show('tickets'),
        },
        ...ownEntries,
      ]
    : ownEntries

  const found = isSearching ? search(entries, query) : entries.filter(({ kind }) => kind === 'App')

  useEffect(() => field.current!.focus(), [])

  /** The Enter key opens the best match. */
  const submit = (event: SubmitEvent): void => {
    event.preventDefault()

    if (isSearching && found[0]) {
      onOpen(found[0].open)
    }
  }

  return (
    <div className="popup start-menu" role="dialog" aria-label="Start menu">
      <form onSubmit={submit}>
        <input
          ref={field}
          type="search"
          aria-label="Search"
          placeholder="Search for apps and settings"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
      <h2>{isSearching ? 'Best match' : 'Pinned'}</h2>
      {found.length === 0 && <p>No results found for “{query.trim()}”</p>}
      <ul className={isSearching ? 'found' : 'pinned'}>
        {found.map(({ program, title, kind, open }) => (
          <li key={title}>
            <button type="button" onClick={() => onOpen(open)}>
              <ProgramIcon program={program} />
              <span>{title}</span>
              {isSearching && <small>{kind}</small>}
            </button>
          </li>
        ))}
      </ul>
      <footer>
        {powerOpen && (
          <div className="power-menu">
            <button type="button" onClick={onShutDown}>
              Shut down
            </button>
            <button type="button" onClick={onRestart}>
              Restart
            </button>
          </div>
        )}
        <button
          type="button"
          aria-label="Power"
          title="Power"
          aria-expanded={powerOpen}
          onClick={() => setPowerOpen(!powerOpen)}
        >
          <PowerIcon />
        </button>
      </footer>
    </div>
  )
}
