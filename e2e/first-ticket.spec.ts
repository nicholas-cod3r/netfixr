import { expect, test, type Locator, type Page } from '@playwright/test'

const centre = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const box = await locator.boundingBox()

  if (!box) {
    throw new Error('not visible')
  }

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const drag = async (page: Page, from: Locator, to: Locator): Promise<void> => {
  const [start, end] = [await centre(from), await centre(to)]
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 8 })
  await page.mouse.up()
}

const ping = async (page: Page, address: string): Promise<void> => {
  await page.getByRole('button', { name: 'Use PC-02' }).click()
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  await page.keyboard.type(`ping ${address}`)
  await page.keyboard.press('Enter')
}

test.beforeEach(async ({ page }, { project }) => {
  await page.goto((project.metadata as { path: string }).path)
})

test('the player finds the unplugged cable and fixes the connection', async ({ page }, {
  project,
}) => {
  const apiCalls: string[] = []

  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) {
      apiCalls.push(request.url())
    }
  })

  await ping(page, '8.8.8.8')
  await expect(page.getByRole('log')).toContainText('transmit failed')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Close ticket' }).click()
  await expect(page.getByRole('status')).toContainText('still there')

  await page.getByRole('button', { name: 'Server room' }).click()
  const loose = page.getByRole('button', { name: /end 2: loose/ })
  // The drag goes on over a button that covers the room, and the plug stays where it is dropped.
  await drag(page, loose, page.getByRole('button', { name: 'Secretariat' }))
  const foot = page.locator('.rack-frame').last()
  await drag(page, loose, foot)
  const [dropped, aim] = [await centre(loose), await centre(foot)]
  expect(Math.hypot(dropped.x - aim.x, dropped.y - aim.y)).toBeLessThan(10)
  await drag(page, loose, page.getByRole('button', { name: 'Port 3 of IT-012, link light off' }))

  await expect(
    page.getByRole('button', { name: 'Port 3 of IT-012, link light on', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Secretariat' }).click()
  await page.getByRole('button', { name: 'Use PC-02' }).click()
  await expect(page.getByRole('log')).toContainText('transmit failed')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('Reply from 8.8.8.8')
  await page.mouse.click(10, 400)
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Close ticket' }).click()
  await expect(page.getByRole('status')).toContainText('Fixed!')

  // Proves that the two projects really exercise two different places.
  expect(apiCalls.length > 0).toBe(project.name === 'engine-on-server')
})

test('the game can be switched to Hungarian', async ({ page }) => {
  await page.getByRole('combobox').selectOption('hu')
  await expect(page.getByRole('heading', { name: 'Nincs internet a titkárságon' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hibajegy lezárása' })).toBeVisible()
})
