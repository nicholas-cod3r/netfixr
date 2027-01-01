import type { PrinterInfo } from '@netfixr/engine'
import { useState } from 'react'
import type { SettingsPage } from '../desktop-state.ts'
import { EditDialog } from './EditDialog.tsx'

export interface PrinterSettingsProps {
  /** Undefined until one is added. */
  readonly printer: PrinterInfo | undefined
  /** The address that is being typed, or null when it is not being edited. */
  readonly printerEdit: string | null
  readonly onPrinterEdit: (address: string | null) => void
  /** Adds the printer or changes its address. Resolves to whether the address was accepted. */
  readonly onSavePrinter: (address: string) => Promise<boolean>
  readonly onRemovePrinter: () => void
  readonly onPrintTestPage: () => void
}

interface Props extends PrinterSettingsProps {
  readonly page: 'devices' | 'printers'
  readonly live: boolean
  readonly onPage: (page: SettingsPage) => void
}

const details: Readonly<Record<PrinterInfo['status'], string>> = {
  ready: 'The printer can be reached',
  offline: 'No printer answers at this IP address',
}

/** What happens to a test page that is still in the queue. */
const progress: Readonly<Record<PrinterInfo['status'], string>> = {
  ready: 'The test page is being sent to the printer',
  offline: 'The test page waits until the printer can be reached',
}

const PrinterIcon = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M 11 15 V 5 H 29 V 15" fill="#fff" stroke="#5c6f80" strokeWidth={2} />
    <rect x={4} y={14} width={32} height={15} rx={3} fill="#5c6f80" />
    <path d="M 11 24 H 29 V 36 H 11 Z" fill="#fff" stroke="#5c6f80" strokeWidth={2} />
    <path d="M 15 28.5 H 25 M 15 32 H 22" stroke="#14618f" strokeWidth={1.5} />
    <circle cx={31} cy={18.5} r={1.5} fill="#4ade80" />
  </svg>
)

/** The pages about what belongs to the computer. Only a network printer does in this office. */
export const PrinterSettings = ({
  printer,
  page,
  printerEdit,
  live,
  onPrinterEdit,
  onPage,
  onSavePrinter,
  onRemovePrinter,
  onPrintTestPage,
}: Props) => {
  /** The player has just had a test page printed. */
  const [sent, setSent] = useState(false)

  if (page === 'devices') {
    return (
      <div className="settings-page">
        <h3>Bluetooth &amp; devices</h3>
        <button type="button" className="settings-row" onClick={() => onPage('printers')}>
          <span>
            <strong>Printers &amp; scanners</strong>
            <small>{printer ? 'Network printer' : 'No printer has been added'}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="settings-page">
        <h3>
          <button type="button" onClick={() => onPage('devices')}>
            Bluetooth &amp; devices
          </button>
          <span aria-hidden="true">›</span> Printers &amp; scanners
        </h3>
        {printer ? (
          <>
            <div className={`settings-status ${printer.status}`}>
              <PrinterIcon />
              <p>
                <strong>Network printer: {printer.status === 'ready' ? 'Ready' : 'Offline'}</strong>
                <span>{details[printer.status]}</span>
              </p>
            </div>
            <div className="settings-row">
              <span>
                IP address: <strong>{printer.address}</strong>
              </span>
              <button
                type="button"
                aria-label="Change the IP address of the printer"
                onClick={() => onPrinterEdit(printer.address)}
              >
                Change
              </button>
            </div>
            <div className="settings-row">
              <span>
                Documents in the print queue: <strong>{printer.waiting}</strong>
                {sent && (
                  <small role="status">
                    {printer.waiting > 0
                      ? progress[printer.status]
                      : 'The test page has been sent to the printer'}
                  </small>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSent(true)
                  onPrintTestPage()
                }}
              >
                Print test page
              </button>
            </div>
            <div className="settings-row">
              <span>Remove this printer from the computer</span>
              <button
                type="button"
                aria-label="Remove the printer"
                onClick={() => {
                  setSent(false)
                  onRemovePrinter()
                }}
              >
                Remove
              </button>
            </div>
          </>
        ) : (
          <div className="settings-row">
            <span>No printer has been added</span>
            <button type="button" onClick={() => onPrinterEdit('')}>
              Add a printer
            </button>
          </div>
        )}
      </div>
      {printerEdit !== null && (
        <EditDialog
          title={printer ? 'Change the IP address' : 'Add a printer'}
          live={live}
          onSave={() => onSavePrinter(printerEdit)}
          onClose={() => onPrinterEdit(null)}
        >
          <label>
            IP address of the printer
            <input
              autoComplete="off"
              maxLength={50}
              spellCheck={false}
              value={printerEdit}
              onChange={(event) => onPrinterEdit(event.target.value)}
            />
          </label>
        </EditDialog>
      )}
    </>
  )
}
