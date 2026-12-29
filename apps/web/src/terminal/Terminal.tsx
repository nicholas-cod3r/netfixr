import type { TerminalEntry } from '@netfixr/engine'
import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { formatResult } from './format.ts'

const PROMPT = 'C:\\>'

interface Props {
  readonly entries: readonly TerminalEntry[]
  /** The line being typed. Kept by the owner, so that it survives leaving the computer. */
  readonly input: string
  readonly t: Messages
  readonly onInput: (input: string) => void
  readonly onRun: (input: string) => void
}

/** A command prompt window. Its title is English like the rest of the simulated system. */
export const Terminal = ({ entries, input, t, onInput, onRun }: Props) => {
  /** Which earlier command the arrow keys have brought back, if any. */
  const [recalled, setRecalled] = useState<number | null>(null)
  const output = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => field.current!.focus(), [])

  useEffect(() => {
    const element = output.current!
    element.scrollTop = element.scrollHeight
  }, [entries])

  const submit = (event: SubmitEvent): void => {
    event.preventDefault()
    setRecalled(null)
    onInput('')
    onRun(input)
  }

  const recall = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
      return
    }

    event.preventDefault()
    const next = (recalled ?? entries.length) + (event.key === 'ArrowUp' ? -1 : 1)
    const entry = entries[next]

    if (entry) {
      setRecalled(next)
      onInput(entry.input)
    } else if (event.key === 'ArrowDown' && recalled !== null) {
      setRecalled(null)
      onInput('')
    }
  }

  return (
    <section className="terminal" onClick={() => field.current!.focus()}>
      <h2>Command Prompt</h2>
      <div className="terminal-output" ref={output}>
        <div role="log">
          {entries.map((entry, index) => (
            <pre key={index}>
              {[`${PROMPT}${entry.input}`, ...formatResult(entry.result)].join('\n')}
            </pre>
          ))}
        </div>
        <form onSubmit={submit}>
          <span aria-hidden="true">{PROMPT}</span>
          <input
            ref={field}
            aria-label={t.commandLine}
            autoComplete="off"
            maxLength={500}
            spellCheck={false}
            value={input}
            onChange={(event) => onInput(event.target.value)}
            onKeyDown={recall}
          />
        </form>
      </div>
    </section>
  )
}
