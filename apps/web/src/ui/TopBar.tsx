import { locales, type Locale } from '@netfixr/content'
import type { ReactNode } from 'react'
import { messages } from '../i18n/messages.ts'

interface Props {
  readonly locale: Locale
  readonly onLocale: (locale: Locale) => void
  /** What belongs to the page, in the middle. */
  readonly children?: ReactNode
}

export const TopBar = ({ locale, onLocale, children }: Props) => (
  <header className="top">
    <div>
      <strong>NetFixr</strong>
    </div>
    {children}
    <label>
      {messages[locale].language}{' '}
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
