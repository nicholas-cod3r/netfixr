import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { LanguageMenu } from './LanguageMenu.tsx'

afterEach(cleanup)

const setup = async () => {
  const onLocale = vi.fn()
  const user = userEvent.setup()
  render(<LanguageMenu locale="en" onLocale={onLocale} />)
  const opener = screen.getByRole('button', { name: 'Language: English' })
  await user.click(opener)
  return { onLocale, user, opener }
}

const list = () => screen.queryByRole('list')

it('lists the languages, and marks the current one', async () => {
  const { user, opener } = await setup()

  const current = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-current')

  expect([current('English'), current('Magyar')]).toEqual(['true', 'false'])
  expect(opener.getAttribute('aria-expanded')).toBe('true')
  await user.click(opener)
  expect(list()).toBeNull()
})

it('closes with the chosen language, and gives the focus back', async () => {
  const { onLocale, user, opener } = await setup()
  await user.click(screen.getByRole('button', { name: 'Magyar' }))
  expect(onLocale).toHaveBeenCalledExactlyOnceWith('hu')
  expect(list()).toBeNull()
  expect(document.activeElement).toBe(opener)
})

it('closes with Escape, which then does nothing else', async () => {
  const { opener } = await setup()
  expect(fireEvent.keyDown(opener, { key: 'a' })).toBe(true)
  expect(list()).not.toBeNull()
  expect(fireEvent.keyDown(opener, { key: 'Escape' })).toBe(false)
  expect(list()).toBeNull()
  expect(fireEvent.keyDown(opener, { key: 'Escape' })).toBe(true)
})

it('closes when the player presses somewhere else', async () => {
  const { onLocale, user } = await setup()
  await user.click(document.body)
  expect(list()).toBeNull()
  expect(onLocale).not.toHaveBeenCalled()
})
