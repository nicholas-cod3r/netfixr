import type { Connector, VisiblePort } from '@netfixr/engine'
import {
  C13Outlet,
  C13Plug,
  C14Inlet,
  C14Plug,
  Gland,
  SchukoOutlet,
  SchukoPlug,
} from './PowerPlugs.tsx'
import { Rj45Jack, Rj45Plug } from './Rj45.tsx'
import { ScJack, ScPlug } from './Sc.tsx'

interface JackProps {
  readonly port: VisiblePort
  readonly index: number
  readonly low?: boolean
}

export const Jack = ({ port, index, low }: JackProps) => {
  switch (port.connector) {
    case 'rj45':
      return <Rj45Jack led={port.led} index={index} low={low} />
    case 'sc':
      return <ScJack />
    case 'inlet':
      return <C14Inlet />
    case 'captive':
      return <Gland />
    case 'schuko':
      return <SchukoOutlet />
    case 'c13':
      return <C13Outlet />
  }
}

interface PlugProps {
  /** What the plug fits into. */
  readonly fits: Exclude<Connector, 'captive'>
  readonly pluggedIn: boolean
}

export const Plug = ({ fits, pluggedIn }: PlugProps) => {
  switch (fits) {
    case 'rj45':
      return <Rj45Plug pluggedIn={pluggedIn} />
    case 'sc':
      return <ScPlug pluggedIn={pluggedIn} />
    case 'inlet':
      return <C13Plug pluggedIn={pluggedIn} />
    case 'schuko':
      return <SchukoPlug pluggedIn={pluggedIn} />
    case 'c13':
      return <C14Plug pluggedIn={pluggedIn} />
  }
}
