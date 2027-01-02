import { locales, type Locale } from '@netfixr/content'
import { useRef, useState } from 'react'
import { messages } from '../i18n/messages.ts'
import { Flag } from './Flag.tsx'
import { usePressOutside } from './use-press-outside.ts'

interface Props {
  readonly locale: Locale
  readonly onLocale: (locale: Locale) => void
}

/** The flag of the language of the game, which opens the list of all the languages. */
export const LanguageMenu = ({ locale, onLocale }: Props) => {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { language, languageName } = messages[locale]
  const label = `${language}: ${languageName}`

  usePressOutside(open, '.language', () => setOpen(false))

  const close = (): void => {
    setOpen(false)
    // Otherwise the focus would be lost together with the list.
    button.current!.focus()
  }

  return (
    <div
      className="language"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          // Only the list: behind it there may be something that the key closes too.
          event.preventDefault()
          close()
        }
      }}
    >
      <button
        ref={button}
        type="button"
        className="language-button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Flag locale={locale} />
      </button>
      {open && (
        <ul>
          {locales.map((item) => (
            <li key={item}>
              <button
                type="button"
                lang={item}
                aria-current={item === locale}
                onClick={() => {
                  onLocale(item)
                  close()
                }}
              >
                <Flag locale={item} />
                {messages[item].languageName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
