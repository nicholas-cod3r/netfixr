import type { Locale } from '@netfixr/content'
import en from 'circle-flags/flags/language/en.svg'
import hu from 'circle-flags/flags/language/hu.svg'

interface Props {
  readonly locale: Locale
}

const flags: Readonly<Record<Locale, string>> = { en, hu }

/** A picture, because Windows has no flags among its emoji. The name of the language is always with it. */
export const Flag = ({ locale }: Props) => <img className="flag" src={flags[locale]} alt="" />
