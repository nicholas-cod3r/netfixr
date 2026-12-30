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

test('the player finds two loose cables and solves two tickets', async ({ page }, { project }) => {
  const apiCalls: string[] = []

  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) {
      apiCalls.push(request.url())
    }
  })

  await page.getByRole('button', { name: /^No internet/ }).click()
  await ping(page, '8.8.8.8')
  await expect(page.getByRole('log')).toContainText('transmit failed')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Close ticket' }).click()
  await expect(page.getByRole('status')).toContainText('still there')

  await page.getByRole('button', { name: 'Server room' }).click()
  // The open ticket must not cover the button.
  await page.getByRole('button', { name: 'Rear of the rack' }).click()
  await expect(page.getByRole('button', { name: /UPS plug: Outlet 4 of IT-014/ })).toBeVisible()
  await page.getByRole('button', { name: 'Front of the rack' }).click()
  const loose = page.getByRole('button', { name: /end 2: loose/ })
  // The drag goes on over a button that covers the room, and the plug stays where it is dropped.
  await drag(page, loose, page.getByRole('button', { name: 'Secretariat' }))
  const gauge = page.locator('.gauge')
  await drag(page, loose, gauge)
  const [dropped, aim] = [await centre(loose), await centre(gauge)]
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

  await page.getByRole('button', { name: 'Back to the tickets' }).click()
  await expect(page.getByRole('button', { name: /^No internet/ })).toContainText('Solved')

  await page.getByRole('button', { name: /does not start/ }).click()
  // The ticket covers the computer until it is put away.
  await page.getByRole('button', { name: 'Ticket', exact: true }).click()
  await page.getByRole('button', { name: /^Power button/ }).click()
  await expect(page.getByRole('status')).toContainText('nothing happens')

  await drag(
    page,
    page.getByRole('button', { name: /wall plug: loose/ }),
    page.getByRole('button', { name: 'Outlet 1 of E1', exact: true }),
  )

  await expect(page.getByRole('button', { name: /wall plug: Outlet 1/ })).toBeVisible()
  await page.getByRole('button', { name: /^Power button/ }).click()
  await expect(page.getByRole('button', { name: /^Power button/ })).toHaveAccessibleName(/light on/)
  await page.getByRole('button', { name: 'Ticket', exact: true }).click()
  await page.getByRole('button', { name: 'Close ticket' }).click()
  await expect(page.getByRole('status')).toContainText('Fixed!')

  // Proves that the two projects really exercise two different places.
  expect(apiCalls.length > 0).toBe(project.name === 'engine-on-server')
})

test('the game can be switched to Hungarian', async ({ page }) => {
  await page.getByRole('combobox').selectOption('hu')
  await page.getByRole('button', { name: /^Nincs internet a titkárságon/ }).click()
  await expect(page.getByRole('heading', { name: 'Nincs internet a titkárságon' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hibajegy lezárása' })).toBeVisible()
})
