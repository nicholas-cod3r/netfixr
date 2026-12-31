import type { NetworkInfo } from '@netfixr/engine'

/** A printer does not care about the internet, so it does not tell anything about it. */
export const printerStatuses: Readonly<Record<NetworkInfo['status'], string>> = {
  connected: 'Connected',
  noInternet: 'Connected',
  disconnected: 'Not connected',
  conflict: 'IP address conflict',
}
