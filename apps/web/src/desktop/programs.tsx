import type { NetworkInfo } from '@netfixr/engine'
import type { ReactNode } from 'react'
import type { Program } from './desktop-state.ts'

/** English like the rest of the simulated system. */
export const networkStatuses: Readonly<Record<NetworkInfo['status'], string>> = {
  connected: 'Connected',
  noInternet: 'No internet access',
  disconnected: 'Not connected',
  conflict: 'IP address conflict',
}

const teeth = Array.from({ length: 8 }, (_item, index) => (
  <rect
    key={index}
    x={17}
    y={3}
    width={6}
    height={8}
    rx={2}
    transform={`rotate(${index * 45} 20 20)`}
  />
))

const pictures: Readonly<Record<Program, ReactNode>> = {
  tickets: (
    <>
      <rect x={6} y={5} width={28} height={33} rx={3} fill="#e08a2e" />
      <rect x={10} y={10} width={20} height={24} rx={1} fill="#fff" />
      <rect x={14} y={2} width={12} height={7} rx={2} fill="#5c6f80" />
      <path
        d="M 13 17 L 15 19 L 18 15 M 21 17 H 27 M 13 26 L 15 28 L 18 24 M 21 26 H 27"
        fill="none"
        stroke="#14618f"
        strokeWidth={2}
      />
    </>
  ),
  settings: (
    <g fill="#5c6f80">
      {teeth}
      <circle cx={20} cy={20} r={9.5} fill="none" stroke="#5c6f80" strokeWidth={6} />
    </g>
  ),
  browser: (
    <g fill="none" stroke="#fff" strokeWidth={2}>
      <circle cx={20} cy={20} r={17} fill="#1f86c4" stroke="none" />
      <circle cx={20} cy={20} r={12} />
      <path d="M 8 20 H 32 M 20 8 C 12 14 12 26 20 32 M 20 8 C 28 14 28 26 20 32" />
    </g>
  ),
  terminal: (
    <>
      <rect x={2} y={5} width={36} height={30} rx={4} fill="#1a2027" stroke="#aeb9c3" />
      <path d="M 9 14 L 16 20 L 9 26 M 19 27 H 29" fill="none" stroke="#fff" strokeWidth={3} />
    </>
  ),
}

export const ProgramIcon = ({ program }: { readonly program: Program }) => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    {pictures[program]}
  </svg>
)

/** A screen with a cable when all is well, a crossed out globe when there is no internet. */
export const NetworkIcon = ({ status }: { readonly status: NetworkInfo['status'] }) => (
  <svg className={`network-icon ${status}`} viewBox="0 0 20 20" aria-hidden="true">
    {status === 'connected' ? (
      <path d="M 12 14 H 2.5 V 4 H 17.5 V 8 M 5 17 H 11 M 8 14 V 17 M 13.5 11 V 8.5 M 16.5 11 V 8.5 M 12.5 11 H 17.5 V 13.5 H 12.5 Z M 15 13.5 V 18" />
    ) : (
      <>
        <path d="M 10.5 16.9 A 7 7 0 1 1 17 9.5 M 3.5 7.5 H 16.5 M 3.5 12.5 H 10 M 10 3 C 6 6.5 6 13.5 10 17 M 10 3 C 11.8 4.6 12.8 7 13 9" />
        <circle className="badge" cx={14.5} cy={14.5} r={4} />
        <path className="badge" d="M 11.8 17.2 L 17.2 11.8" />
      </>
    )}
  </svg>
)

export const SoundIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M 3 7.5 H 6 L 10 4 V 16 L 6 12.5 H 3 Z M 12.5 7.5 A 4 4 0 0 1 12.5 12.5 M 14.7 5.2 A 7 7 0 0 1 14.7 14.8" />
  </svg>
)

export const PowerIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M 10 2.5 V 9.5 M 6.2 5 A 6.5 6.5 0 1 0 13.8 5" />
  </svg>
)
