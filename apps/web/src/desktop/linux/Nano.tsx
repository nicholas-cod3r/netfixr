import type { VisibleEditor } from '@netfixr/engine'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { NanoQuestion, NanoState } from '../desktop-state.ts'
import { controlLetter } from '../../terminal/control-key.ts'

interface Props {
  readonly file: VisibleEditor
  /** Null while nothing has been done with the file. */
  readonly state: NanoState | null
  /** Whether it is in the window in front, which gets what is typed. */
  readonly active: boolean
  readonly onChange: (state: NanoState) => void
  /** Resolves to whether it was saved. */
  readonly onSave: (text: string) => Promise<boolean>
  readonly onClose: () => void
}

interface Shortcut {
  /** As it is written on the screen: `^` is the Ctrl key. */
  readonly key: string
  readonly label: string
  readonly run: () => void
}

const countLines = (text: string): string => {
  const count = text === '' ? 0 : text.replace(/\n$/, '').split('\n').length
  return `${count} ${count === 1 ? 'line' : 'lines'}`
}

const greet = ({ path, text, isNew, writable }: VisibleEditor): string => {
  if (!writable) {
    return `[ File '${path}' is unwritable ]`
  }

  return isNew ? '[ New File ]' : `[ Read ${countLines(text)} ]`
}

/** The name of a key as it is written on the screen. */
const nameOf = (event: KeyboardEvent): string => {
  const { key } = event
  const letter = controlLetter(event)

  if (key === 'Escape') {
    return '^C'
  }

  return letter ? `^${letter.toUpperCase()}` : key.length === 1 ? key.toUpperCase() : key
}

/** The text editor that most Linux computers have. It takes the place of the command line. */
export const Nano = ({ file, state, active, onChange, onSave, onClose }: Props) => {
  const field = useRef<HTMLTextAreaElement>(null)

  const { text, question, message } = state ?? {
    text: file.text,
    question: null,
    message: greet(file),
  }

  const isModified = text !== file.text

  useEffect(() => {
    if (active) {
      field.current!.focus()
    }
  }, [active, question])

  const ask = (next: NanoQuestion | null): void => onChange({ text, question: next, message: '' })

  const save = async (): Promise<void> => {
    if (!file.writable) {
      onChange({
        text,
        question: null,
        message: `[ Error writing ${file.path}: Permission denied ]`,
      })

      return
    }

    // Real files end with a line break, which nano adds when it is missing.
    const saved = text === '' || text.endsWith('\n') ? text : `${text}\n`

    if (!(await onSave(saved))) {
      ask(null)
    } else if (question === 'saveAndExit') {
      onClose()
    } else {
      onChange({ text: saved, question: null, message: `[ Wrote ${countLines(saved)} ]` })
    }
  }

  const cancel: Shortcut = { key: '^C', label: 'Cancel', run: () => ask(null) }

  const shortcuts: readonly Shortcut[] =
    question === null
      ? [
          { key: '^O', label: 'Write Out (save)', run: () => ask('save') },
          { key: '^X', label: 'Exit', run: () => (isModified ? ask('exit') : onClose()) },
        ]
      : question === 'exit'
        ? [
            { key: 'Y', label: 'Yes', run: () => ask('saveAndExit') },
            { key: 'N', label: 'No', run: onClose },
            cancel,
          ]
        : [{ key: 'Enter', label: 'Confirm', run: () => void save() }, cancel]

  const prompt = question === 'exit' ? 'Save modified buffer?' : `File Name to Write: ${file.path}`

  return (
    <div
      className="nano"
      role="dialog"
      aria-label="GNU nano"
      onKeyDown={(event) => {
        // With Shift it leads out of the window, for those who have no mouse.
        if (event.key === 'Tab' && !event.shiftKey && event.target === field.current) {
          event.preventDefault()

          if (question === null) {
            const { selectionStart, selectionEnd } = field.current
            // Written into the field first, because that leaves the cursor in the right place.
            field.current.setRangeText('\t', selectionStart, selectionEnd, 'end')
            onChange({ text: field.current.value, question, message: '' })
          }

          return
        }

        const shortcut = shortcuts.find(({ key }) => key === nameOf(event))

        // Otherwise the browser would open or cut something, or the player would leave the computer.
        if (shortcut) {
          event.preventDefault()
          shortcut.run()
          return
        }

        const letter = controlLetter(event)

        // Those for editing work as everywhere else. The rest would do something with the page.
        if (letter && !['a', 'c', 'v', 'y', 'z'].includes(letter)) {
          event.preventDefault()

          // Saves without asking.
          if (letter === 's' && question === null) {
            void save()
          }
        }
      }}
    >
      <p className="nano-title">
        <span>GNU nano</span>
        <span>{file.path}</span>
        <span>{isModified && 'Modified'}</span>
      </p>
      <textarea
        ref={field}
        aria-label={`Text of ${file.path}`}
        autoCapitalize="off"
        maxLength={4000}
        readOnly={question !== null}
        spellCheck={false}
        wrap="off"
        value={text}
        onChange={(event) => onChange({ text: event.target.value, question: null, message: '' })}
      />
      <p className={question ? 'nano-message question' : 'nano-message'} role="status">
        <span>{question ? prompt : message}</span>
      </p>
      <p className="nano-shortcuts">
        {shortcuts.map(({ key, label, run }) => (
          <button key={key} type="button" onClick={run}>
            <kbd>{key}</kbd> {label}
          </button>
        ))}
      </p>
    </div>
  )
}
