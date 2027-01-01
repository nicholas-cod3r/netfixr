import type { NetworkInfo, NetworkInput } from '@netfixr/engine'
import type { SettingsPage } from '../desktop-state.ts'
import { NetworkSettings } from './NetworkSettings.tsx'
import { PrinterSettings, type PrinterSettingsProps } from './PrinterSettings.tsx'

interface Props extends PrinterSettingsProps {
  readonly network: NetworkInfo
  readonly page: SettingsPage
  /** What has been typed over the network settings, or null when they are not being edited. */
  readonly edit: NetworkInput | null
  readonly live: boolean
  readonly onEdit: (edit: NetworkInput | null) => void
  readonly onPage: (page: SettingsPage) => void
  /** Resolves to whether the network settings were accepted. */
  readonly onSave: (input: NetworkInput) => Promise<boolean>
}

const areas = [
  { title: 'Bluetooth & devices', first: 'devices', pages: ['devices', 'printers'] },
  { title: 'Network & internet', first: 'network', pages: ['network', 'ethernet'] },
] as const satisfies readonly {
  readonly title: string
  readonly first: SettingsPage
  readonly pages: readonly SettingsPage[]
}[]

/** The content of the settings window. There are only as many pages as the tickets need. */
export const Settings = ({ network, page, edit, live, onEdit, onPage, onSave, ...rest }: Props) => (
  <div className="settings-areas">
    <nav aria-label="Settings">
      {areas.map(({ title, first, pages }) => (
        <button
          key={first}
          type="button"
          aria-current={pages.some((item) => item === page) ? 'true' : undefined}
          onClick={() => onPage(first)}
        >
          {title}
        </button>
      ))}
    </nav>
    {page === 'network' || page === 'ethernet' ? (
      <NetworkSettings
        network={network}
        page={page}
        edit={edit}
        live={live}
        onEdit={onEdit}
        onPage={onPage}
        onSave={onSave}
      />
    ) : (
      <PrinterSettings {...rest} page={page} live={live} onPage={onPage} />
    )}
  </div>
)
