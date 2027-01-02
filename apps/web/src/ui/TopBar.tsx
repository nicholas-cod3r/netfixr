import type { Locale } from '@netfixr/content'
import type { ReactNode } from 'react'
import { LanguageMenu } from './LanguageMenu.tsx'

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
    <LanguageMenu locale={locale} onLocale={onLocale} />
  </header>
)
