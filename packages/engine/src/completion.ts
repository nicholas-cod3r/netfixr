import { findPath, parentOf } from './files.ts'
import { commandNames, needsShell } from './linux-shell.ts'
import type { VisibleTerminal } from './observe.ts'

export interface Completion {
  /** What was typed, continued as far as there is only one way to go on. */
  readonly line: string
  /** The ways to go on, when there are more than one. */
  readonly choices: readonly string[]
}

type Files = NonNullable<VisibleTerminal['files']>

/** Directories end with a slash. */
const findNames = ({ directory, paths }: Files, typed: string): readonly string[] => {
  const place = findPath(directory, typed)

  return paths
    .map((path) => path.replace(/\/$/, ''))
    .flatMap((path, index) =>
      path !== '' && parentOf(path) === place
        ? [paths[index]!.slice(path.lastIndexOf('/') + 1)]
        : [],
    )
}

const startOf = (words: readonly string[]): string =>
  words.reduce((start, word) => {
    let length = 0

    while (length < start.length && start[length] === word[length]) {
      length += 1
    }

    return start.slice(0, length)
  })

/** What can follow a word of the `ip` command. */
const wordsAfter: ReadonlyMap<string | undefined, readonly string[]> = new Map([
  ['ip', ['address', 'route']],
  ['address', ['add', 'show']],
  ['route', ['add', 'show']],
  ['dev', ['eth0']],
])

/** What can follow the given words, and the part of the last word that is already certain. */
const findChoices = (
  files: Files,
  before: readonly string[],
  word: string,
): readonly [certain: string, choices: readonly string[]] => {
  const isSudo = before[0] === 'sudo'
  const [command] = before.filter((item) => item !== 'sudo')

  switch (command) {
    case undefined:
      return ['', commandNames.filter((name) => !isSudo || !needsShell(name))]

    case 'ip':
      return ['', wordsAfter.get(before.at(-1)) ?? []]

    case 'cat':
    case 'cd':
    case 'ls':

    case 'nano': {
      // They are complete, but it could go on from there.
      if (/(^|\/)\.\.$|^~$/.test(word)) {
        return ['', [`${word}/`]]
      }

      const certain = word.slice(0, word.lastIndexOf('/') + 1)
      const names = findNames(files, certain)
      return [certain, command === 'cd' ? names.filter((name) => name.endsWith('/')) : names]
    }

    default:
      return ['', []]
  }
}

/** What the Tab key does on the command line of Linux. `line` is what stands before the cursor. */
export const complete = ({ files }: VisibleTerminal, line: string): Completion => {
  if (!files) {
    return { line, choices: [] }
  }

  const words = line.trimStart().split(/\s+/)
  const word = words.at(-1)!
  const [certain, all] = findChoices(files, words.slice(0, -1), word)
  const choices = all.filter((choice) => choice.startsWith(word.slice(certain.length)))
  const start = line.slice(0, line.length - word.length) + certain
  const [only, ...others] = choices

  if (only === undefined) {
    return { line, choices }
  }

  return others.length > 0
    ? { line: start + startOf(choices), choices }
    : { line: `${start}${only}${only.endsWith('/') ? '' : ' '}`, choices: [] }
}
