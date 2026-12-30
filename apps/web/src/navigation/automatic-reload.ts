/** The part of Vite's `import.meta.hot` that is needed here. */
interface Hot {
  readonly on: (event: 'vite:beforeFullReload' | 'vite:ws:disconnect', listener: () => void) => void
}

/**
 * While developing, Vite reloads the page when the code changes or its server comes back. Nobody is
 * leaving the game then, so the browser must not ask.
 *
 * To be called before the game is drawn: browsers call these listeners in the order in which they
 * were added, so this one has to come before the one that asks.
 */
export const reloadWithoutAsking = (hot: Hot): void => {
  let isAutomatic = false

  const expectReload = (): void => {
    isAutomatic = true
  }

  hot.on('vite:beforeFullReload', expectReload)
  hot.on('vite:ws:disconnect', expectReload)

  window.addEventListener('beforeunload', (event) => {
    if (isAutomatic) {
      event.stopImmediatePropagation()
    }
  })
}
