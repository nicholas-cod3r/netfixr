import { isMet, isSolved } from './evaluate.ts'
import type { GameState, HintLevel } from './model.ts'

/** Takes the place of a step when there is nothing left to do. */
export const SOLVED = 'solved'

/** Judges the state, like the goals do, so it does not matter in which order the player works. */
const findNextStep = (state: GameState): string => {
  const next = isSolved(state, state.goals)
    ? undefined
    : state.hints.find(({ until }) => !until.some((condition) => isMet(state, condition)))

  return next?.id ?? SOLVED
}

/**
 * The second level belongs to the tip that the player is looking at. If that has been done meanwhile,
 * the next one starts with its first level. What the player has been told before is told again.
 */
export const askHint = (state: GameState, asked: HintLevel): GameState => {
  const stepId = findNextStep(state)
  const given = stepId === state.hint?.stepId ? asked : 1
  const level = state.hintLevels[stepId] === 2 ? 2 : given
  return { ...state, hintLevels: { ...state.hintLevels, [stepId]: level }, hint: { stepId, level } }
}
