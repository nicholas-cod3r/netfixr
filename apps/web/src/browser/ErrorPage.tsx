import type { PageError } from '@netfixr/engine'

/** English like the rest of the simulated system. */
const texts: Readonly<
  Record<PageError, { readonly title: string; readonly detail: string; readonly code: string }>
> = {
  offline: {
    title: 'You are offline',
    detail: 'This computer has no working network connection.',
    code: 'ERR_INTERNET_DISCONNECTED',
  },
  noNameServer: {
    title: 'This site cannot be reached',
    detail: 'No DNS server has told the IP address of {host}.',
    code: 'ERR_NAME_RESOLUTION_FAILED',
  },
  unknownName: {
    title: 'This site cannot be reached',
    detail: 'There is no site called {host}. Check whether the name is spelled correctly.',
    code: 'ERR_NAME_NOT_RESOLVED',
  },
  timedOut: {
    title: 'This site cannot be reached',
    detail: '{host} took too long to respond.',
    code: 'ERR_CONNECTION_TIMED_OUT',
  },
  unreachable: {
    title: 'This site cannot be reached',
    detail: 'Nothing on the network has answered on the way to {host}.',
    code: 'ERR_ADDRESS_UNREACHABLE',
  },
  refused: {
    title: 'This site cannot be reached',
    detail: '{host} refused to connect. It does not offer any web page.',
    code: 'ERR_CONNECTION_REFUSED',
  },
}

interface Props {
  readonly host: string
  readonly reason: PageError
}

export const ErrorPage = ({ host, reason }: Props) => {
  const { title, detail, code } = texts[reason]
  return (
    <div className="site error-site" role="alert">
      <h3>{title}</h3>
      <p>{detail.replace('{host}', () => host)}</p>
      <code>{code}</code>
    </div>
  )
}
