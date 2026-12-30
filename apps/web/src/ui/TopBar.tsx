import { locales, type Locale } from '@netfixr/content'
import type { ReactNode } from 'react'
import { messages } from '../i18n/messages.ts'

interface Props {
  readonly locale: Locale
  readonly onLocale: (locale: Locale) => void
  /** Leads back to the list of tickets. Left out on the list itself. */
  readonly onTickets?: () => void
  /** What belongs to the page, in the middle. */
  readonly children?: ReactNode
}

export const TopBar = ({ locale, onLocale, onTickets, children }: Props) => {
  const t = messages[locale]
  return (
    <header className="top">
      <div>
        <strong>NetFixr</strong>
        {onTickets && (
          <button type="button" className="back" onClick={onTickets}>
            {t.tickets}
          </button>
        )}
      </div>
      {children}
      <label>
        {t.language}{' '}
        <select value={locale} onChange={(event) => onLocale(event.target.value as Locale)}>
          {locales.map((item) => (
            <option key={item} value={item}>
              {messages[item].languageName}
            </option>
          ))}
        </select>
      </label>
    </header>
  )
}
