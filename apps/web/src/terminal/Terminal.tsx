import { complete, type TerminalEntry, type VisibleTerminal } from '@netfixr/engine'
import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react'
import type { Messages } from '../i18n/messages.ts'
import { controlLetter } from './control-key.ts'

interface Props {
  readonly shown: VisibleTerminal
  /** The line being typed. Kept by the owner, so that it survives leaving the computer. */
  readonly input: string
  /** Whether it is the window in front, which gets what is typed. */
  readonly active: boolean
  readonly t: Messages
  readonly onInput: (input: string) => void
  readonly onRun: (input: string) => void
  /** The player stops the command that is running. */
  readonly onInterrupt: () => void
  /** The player leaves the terminal from the keyboard. */
  readonly onExit: () => void
}

/** Only Enter was pressed. */
const isBlank = ({ input }: TerminalEntry): boolean => input.trim() === ''

/** The content of a command line window. */
export const Terminal = ({
  shown,
  input,
  active,
  t,
  onInput,
  onRun,
  onInterrupt,
  onExit,
}: Props) => {
  const { entries, prompt, files, running } = shown
  /** Which earlier command the arrow keys have brought back, if any. */
  const [recalled, setRecalled] = useState<number | null>(null)
  /** What the Tab key has offered, with the line it was pressed on. */
  const [offer, setOffer] = useState<readonly string[] | null>(null)
  const lastKey = useRef('')
  const output = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  /** Whether the end is in sight. Somebody who reads what is above must not be taken away from it. */
  const atEnd = useRef(true)
  const onScreen = entries.slice(entries.findLastIndex(({ clear }) => clear) + 1)

  useEffect(() => {
    if (active) {
      field.current!.focus()
    }
  }, [active])

  useEffect(() => {
    if (atEnd.current) {
      const element = output.current!
      element.scrollTop = element.scrollHeight
    }
  }, [entries, offer])

  const dropLine = (): void => {
    setRecalled(null)
    setOffer(null)
    onInput('')
  }

  const submit = (event: SubmitEvent): void => {
    event.preventDefault()

    if (running) {
      // It is refused with a message that tells how to go on, so the line is kept until then.
      onRun(input)
      return
    }

    atEnd.current = true
    dropLine()

    // Only Linux tells capital letters from small ones.
    if ((files ? input : input.toLowerCase()).trim() === 'exit') {
      onExit()
    } else {
      onRun(input)
    }
  }

  const recall = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
      return
    }

    event.preventDefault()
    // Empty lines are not worth going back to.
    const history = entries.filter((entry) => !isBlank(entry))
    const next = (recalled ?? history.length) + (event.key === 'ArrowUp' ? -1 : 1)
    const entry = history[next]

    if (entry) {
      setRecalled(next)
      onInput(entry.input)
    } else if (event.key === 'ArrowDown' && recalled !== null) {
      setRecalled(null)
      onInput('')
    }
  }

  /** Replaces a part of the line, and leaves the cursor there. */
  const replace = (target: HTMLInputElement, text: string, from: number, to: number): void => {
    // Written into the field first, because that leaves the cursor in the right place.
    target.setRangeText(text, from, to, 'end')
    onInput(target.value)
  }

  /** As in bash: the first press goes on as far as it is certain, the second one shows the choices. */
  const completeWord = (event: KeyboardEvent<HTMLInputElement>, isRepeated: boolean): void => {
    event.preventDefault()
    const { currentTarget } = event
    const cursor = currentTarget.selectionStart!
    const typed = input.slice(0, cursor)
    const { line, choices } = complete(shown, typed)

    if (line !== typed) {
      replace(currentTarget, line, 0, cursor)
    } else if (isRepeated && choices.length > 0) {
      setOffer([input, choices.join('  ')])
    }
  }

  const hasSelection = ({ selectionStart, selectionEnd }: HTMLInputElement): boolean =>
    selectionStart !== selectionEnd || document.getSelection()!.toString() !== ''

  /** The Ctrl keys of bash, most of which the browser would use for something else. */
  const control = (event: KeyboardEvent<HTMLInputElement>, letter: string): void => {
    const target = event.currentTarget
    const [start, end] = [target.selectionStart!, target.selectionEnd!]

    // Copying and pasting works as everywhere else.
    if (['v', 'x', 'z'].includes(letter) || (letter === 'c' && hasSelection(target))) {
      return
    }

    event.preventDefault()

    switch (letter) {
      case 'a':
        target.setSelectionRange(0, 0)
        break
      case 'c':
        dropLine()
        break

      case 'd': {
        if (input !== '') {
          replace(target, '', start, Math.max(end, start + 1))
        } else if (!running) {
          onExit()
        }

        break
      }

      case 'e':
        target.setSelectionRange(input.length, input.length)
        break
      case 'k':
        replace(target, '', start, input.length)
        break
      case 'l':
        onRun('clear')
        break
      case 'u':
        replace(target, '', 0, start)
    }
  }

  const press = (event: KeyboardEvent<HTMLInputElement>): void => {
    const isRepeated = lastKey.current === event.key
    lastKey.current = event.key
    const letter = controlLetter(event)

    // With Shift it leads out of the window, for those who have no mouse.
    if (event.key === 'Tab' && !event.shiftKey) {
      completeWord(event, isRepeated)
    } else if (letter === 'c' && running && !hasSelection(event.currentTarget)) {
      event.preventDefault()
      atEnd.current = true
      dropLine()
      onInterrupt()
    } else if (letter && files) {
      control(event, letter)
    } else {
      recall(event)
    }
  }

  return (
    <div
      className="terminal-output"
      ref={output}
      onClick={() => field.current!.focus()}
      onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
        // Not exactly, because the position may be a fraction.
        atEnd.current = scrollHeight - scrollTop - clientHeight < 5
      }}
    >
      <div role="log">
        {onScreen.map((entry, index) => (
          <pre key={index} className={isBlank(entry) ? 'blank' : undefined}>
            <span className="prompt">{entry.prompt}</span>
            {[entry.input, ...entry.output].join('\n')}
          </pre>
        ))}
      </div>
      {offer && (
        <pre role="status">
          <span className="prompt">{prompt}</span>
          {offer.join('\n')}
        </pre>
      )}
      <form onSubmit={submit}>
        {!running && (
          <span className="prompt" aria-hidden="true">
            {prompt}
          </span>
        )}
        <input
          ref={field}
          aria-label={t.commandLine}
          autoCapitalize="off"
          autoComplete="off"
          maxLength={500}
          spellCheck={false}
          value={input}
          onChange={(event) => onInput(event.target.value)}
          onKeyDown={press}
        />
      </form>
    </div>
  )
}
