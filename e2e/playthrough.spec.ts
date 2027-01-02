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

/** Starts the ticket on the player's own computer, and walks to the room. */
const startTicket = async (page: Page, title: RegExp, room: string): Promise<void> => {
  const monitor = page.getByRole('dialog', { name: 'PC-04' })

  // The computer that the player has left without standing up is still in use.
  if (!(await monitor.isVisible())) {
    await page.getByRole('button', { name: 'Use PC-04' }).click()
  }

  await monitor.getByRole('button', { name: title }).click()
  await monitor.getByRole('button', { name: 'Start working on it' }).click()
  await expect(monitor).toContainText('You are working on this ticket')
  await page.getByRole('button', { name: room, exact: true }).click()
  await expect(monitor).toBeHidden()
}

/** With the ticket put away, as it is at first. */
const closeTicket = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Ticket', exact: true }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
}

const ping = async (page: Page, address: string): Promise<void> => {
  await page.getByRole('button', { name: 'Use PC-02' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.keyboard.type('cmd')
  await page.keyboard.press('Enter')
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

  await startTicket(page, /^No internet in the secretariat/, 'Secretariat')
  await ping(page, '8.8.8.8')
  await expect(page.getByRole('log')).toContainText('transmit failed')

  const tip = page.getByRole('note')
  const askForTip = page.getByRole('button', { name: 'Tip', exact: true })
  await askForTip.click()
  await expect(tip).toContainText('Follow the line of PC-02')
  await page.getByRole('button', { name: 'More precise tip' }).click()
  await expect(tip).toContainText('plug it into a free port')
  await page.keyboard.press('Escape')
  await expect(tip).toBeHidden()
  await expect(page.getByRole('dialog')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await closeTicket(page)
  await expect(page.getByRole('status')).toContainText('still there')

  await page.getByRole('button', { name: 'Server room' }).click()
  // The open ticket must not cover the button.
  await page.getByRole('button', { name: 'Rear of the rack' }).click()
  await expect(page.getByRole('button', { name: /UPS plug: Outlet 4 of IT-014/ })).toBeVisible()
  await page.getByRole('button', { name: 'Front of the rack' }).click()
  const loose = page.getByRole('button', { name: /end 2: loose/ })
  // The drag goes on over a button that covers the room, and the plug stays where it is dropped.
  await drag(page, loose, page.getByRole('button', { name: 'Tip', exact: true }))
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
  await askForTip.click()
  await expect(tip).toContainText('Everything works')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')

  await expect(page.getByRole('button', { name: /^No internet in the secretariat/ })).toContainText(
    'Solved',
  )

  await startTicket(page, /does not start/, 'Open-plan office')
  await page.getByRole('button', { name: /^Power button of PC-01/ }).click()
  await expect(page.getByRole('status')).toBeEmpty()

  await drag(
    page,
    page.getByRole('button', { name: /wall plug: loose/ }),
    page.getByRole('button', { name: 'Outlet 1 of E1', exact: true }),
  )

  await expect(page.getByRole('button', { name: /wall plug: Outlet 1/ })).toBeVisible()
  await page.getByRole('button', { name: /^Power button of PC-01/ }).click()

  await expect(page.getByRole('button', { name: /^Power button of PC-01/ })).toHaveAccessibleName(
    /light on/,
  )

  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')

  // Proves that the two projects really exercise two different places.
  expect(apiCalls.length > 0).toBe(project.name === 'engine-on-server')
})

test('the player finds a broken wire with the cable tester', async ({ page }) => {
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  const lamps = page.getByRole('img', { name: /^Lamps of MASTER/ })
  await startTicket(page, /since the whiteboard/, 'Open-plan office')
  await button('Tools').click()
  // A tool can be dragged into the room and back into the bag, or taken with a click.
  // Hovering waits until the bag has slid in.
  await button('Cable tester, REMOTE: take out').hover()
  const remote = page.locator('.room .testerRemote .body')
  await drag(page, button('Cable tester, REMOTE: take out'), page.locator('.whiteboard'))
  const [dropped, aim] = [await centre(remote), await centre(page.locator('.whiteboard'))]
  expect(Math.hypot(dropped.x - aim.x, dropped.y - aim.y)).toBeLessThan(10)
  await drag(page, remote, page.locator('.pot'))
  await drag(page, remote, button(/^Cable tester, MASTER/))
  await expect(remote).toBeHidden()
  await button('Cable tester, REMOTE: take out').click()
  await drag(page, button(/^Blue cable, end 1: Port LAN/), button('Port RJ45 of REMOTE'))
  await page.getByRole('button', { name: 'Server room', exact: true }).click()
  // The drawer has closed when something else was pressed.
  await button('Tools').click()
  await button('Cable tester, MASTER: take out').click()
  await drag(page, button(/^Yellow cable, end 2: Port 2/), button('Port RJ45 of MASTER'))
  await expect(lamps).toHaveAccessibleName('Lamps of MASTER, lit: 1, 2, 4, 5, 6, 7, 8')

  // There is another line to the same wall socket.
  await drag(page, button(/^Yellow cable, end 1/), button(/^Port W2 of/))
  await drag(page, button(/^Yellow cable, end 2/), button(/^Port 2 of IT-012/))
  await page.getByRole('button', { name: 'Open-plan office', exact: true }).click()
  await drag(page, button(/^Blue cable, end 1: Port RJ45/), button(/^Port LAN of PC-01/))
  await drag(page, button(/^Blue cable, end 2/), button(/^Port W2 of/))

  await expect(
    page.getByRole('button', { name: 'Port LAN of PC-01, link light on', exact: true }),
  ).toBeVisible()

  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the player tries the tester on the spare cable, then has the wall repaired', async ({
  page,
}) => {
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  const lamps = page.getByRole('img', { name: /^Lamps of MASTER/ })
  const loose = page.getByRole('button', { name: /^Spare UTP cable, end \d: loose/ })
  await startTicket(page, /since the whiteboard/, 'Open-plan office')
  await button('Tools').click()
  await button('Cable tester, MASTER: take out').click()
  await button('Cable tester, REMOTE: take out').click()
  await drag(page, button('Spare UTP cable: take out'), page.locator('.whiteboard'))
  await expect(loose).toHaveCount(2)
  await drag(page, button(/^Spare UTP cable, end 1/), button('Port RJ45 of MASTER'))
  await drag(page, button(/^Spare UTP cable, end 2/), button('Port RJ45 of REMOTE'))
  await expect(lamps).toHaveAccessibleName('Lamps of MASTER, lit: 1, 2, 3, 4, 5, 6, 7, 8')

  // The other end comes along, though it is still plugged in.
  await drag(page, button(/^Spare UTP cable, end 1/), button('Spare UTP cable: put away'))
  await expect(page.getByRole('button', { name: /^Spare UTP cable, end/ })).toHaveCount(0)
  await expect(button('Spare UTP cable: take out')).toBeVisible()

  await button('Call the technician').click()
  await page.getByText('W1', { exact: true }).last().click()
  await page.getByText('Broken wire', { exact: true }).click()
  await button('Request the repair').click()
  await expect(page.getByRole('status')).toContainText('has replaced the damaged cable')
  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

/** Of the only computer in the room. */
const expectPictureInGlass = async (page: Page): Promise<void> => {
  const [picture, glass] = await Promise.all(
    ['.monitor-pictures > div', '.room .glass'].map((name) => page.locator(name).boundingBox()),
  )

  for (const side of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(picture![side] - glass![side])).toBeLessThan(1)
  }
}

test('the player corrects the network settings of a computer', async ({ page }) => {
  // Packets that get no answer and a restart take as long here as for the player.
  test.slow()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name })
  const editor = page.getByRole('dialog', { name: 'Edit IP settings' })
  await startTicket(page, /computer was brought back/, 'Secretariat')
  await ping(page, '8.8.8.8')
  await expect(page.getByRole('log')).toContainText('Reply from 192.168.10.22: Destination host')
  await button('Network: No internet access').click()
  await button('Network and internet settings').click()
  // The ticket that has been put away beside the room must not be scrolled into sight.
  expect(await page.locator('.game').evaluate((game) => game.scrollLeft)).toBe(0)
  await page.getByRole('button', { name: /^Ethernet/ }).click()

  // The title of the window moves it, also over other windows, but not out of the screen.
  const title = page.getByRole('heading', { name: 'Settings', exact: true })
  const [before, corner] = [await centre(title), await centre(button('Start'))]
  await drag(page, title, page.getByRole('log'))
  expect((await centre(title)).x).toBeLessThan(before.x)
  const tray = button('Network: No internet access')
  await drag(page, title, tray)
  expect((await centre(title)).y).toBeLessThan(corner.y)
  // The taskbar stays in front.
  await tray.click({ trial: true })
  // Its upper half can still be reached.
  await title.dblclick({ position: { x: 20, y: 4 } })

  // Esc closes only what is on top. The computer stays.
  await button('Edit IP assignment').click()
  await expect(field('IP address')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  await button('Start').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Start menu' })).toBeHidden()
  await button('Edit IP assignment').click()
  await field('IP address').fill('192.168.1.21')

  // A look at a computer that works. Both of them stay open.
  await button('Open-plan office').click()
  await button('Use PC-01').click()
  await expect(button('Network: Connected')).toBeVisible()
  await button('Secretariat').click()
  await expect(field('IP address')).toHaveValue('192.168.1.21')
  await field('Gateway').fill('192.168.1.1')
  await button('Save').click()
  await expect(button('Network: IP address conflict')).toBeVisible()
  await button('Edit IP assignment').click()
  await field('IP address').fill('192.168.1.22')
  await page.keyboard.press('Enter')
  await expect(button('Network: Connected')).toBeVisible()
  await button('Command Prompt').click()
  await expect(field('Command')).toBeFocused()
  // The one from the beginning may still be running.
  await page.keyboard.press('Control+c')
  await expect(page.getByRole('log')).toContainText('Ping statistics')
  await page.keyboard.type('ping -t 8.8.8.8')
  await page.keyboard.press('Enter')
  // The packets follow each other by themselves, until they are stopped.
  await expect(page.getByRole('log')).toContainText(/(Reply from 8\.8\.8\.8.*\s*){2}/)
  await page.keyboard.press('Control+c')
  await expect(page.getByRole('log')).toContainText('(0% loss)')

  // A line is left empty after the command, but not between the prompts that Enter brings.
  const lines = page.getByRole('log').locator('pre')
  const count = await lines.count()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(lines).toHaveCount(count + 2)

  const [command, first, second] = await lines.evaluateAll((all) =>
    all.slice(-3).map((line) => line.getBoundingClientRect().toJSON() as DOMRect),
  )

  expect(first!.top - command!.bottom).toBeCloseTo(first!.height, 0)
  expect(second!.top - first!.bottom).toBeCloseTo(0, 0)

  await button('Start').click()
  await button('Power').click()
  await button('Restart').click()
  const monitor = page.getByRole('dialog', { name: 'PC-02' })
  await expect(monitor).toContainText('Restarting')
  await expect(monitor).toContainText('Starting…')
  await expect(button('Network: Connected')).toBeVisible()
  await expect(page.getByRole('log')).toBeHidden()
  await button('Back to the room').click()

  // The picture behind the drawing is exactly where the glass of the monitor is.
  await expectPictureInGlass(page)

  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the player lets the router give the addresses', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })

  const assignment = page.getByRole('combobox', { name: 'IP assignment' })

  await startTicket(page, /computer was brought back/, 'Secretariat')
  await button('Open-plan office').click()
  await button('Use PC-01').click()
  await button('Start').click()
  await button('Web Browser').click()
  await expect(field('Address')).toBeFocused()
  await page.keyboard.type('192.168.1.1')
  await page.keyboard.press('Enter')
  await page.getByRole('checkbox').check()
  await button('Save').click()
  await expect(page.getByText('The settings have been saved.')).toBeVisible()

  await button('Secretariat').click()
  await button('Use PC-02').click()
  await button('Network: No internet access').click()
  await button('Network and internet settings').click()
  await page.getByRole('button', { name: /^Ethernet/ }).click()
  await button('Edit IP assignment').click()
  await assignment.selectOption('Automatic (DHCP)')
  await button('Save').click()
  await expect(button('Network: Connected')).toBeVisible()
  await button('Back to the room').click()

  // The printer has a screen of its own.
  await button('Use PRN-01').click()
  await button('Network settings').click()
  await assignment.selectOption('Automatic (DHCP)')
  await button('Save').click()
  await expect(page.getByRole('dialog', { name: 'PRN-01' })).toContainText('192.168.1.101')
  await button('Back to the room').click()

  await button('Open-plan office').click()
  await expect(page.getByRole('row', { name: /^PC-02 .* 192\.168\.1\.100/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^PRN-01 .* 192\.168\.1\.101/ })).toBeVisible()
  await button('Back to the room').click()
  await button('Server room').click()
  await expect(button('Port WAN of IT-013, link light on')).toBeVisible()
  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the player finds out why a new computer gets no address', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })
  const terminal = page.getByRole('log')
  await startTicket(page, /^The new computer gets no internet/, 'Secretariat')
  await button('Use PC-02').click()
  await button('Start').click()
  await button('Command Prompt').click()
  await page.keyboard.type('ipconfig')
  await page.keyboard.press('Enter')
  await expect(terminal).toContainText('169.254.')

  await button('Open-plan office').click()
  await button('Use PC-01').click()
  await button('Start').click()
  await button('Web Browser').click()
  await page.keyboard.type('192.168.1.1')
  await page.keyboard.press('Enter')

  await expect(
    page.getByRole('table', { name: 'Devices' }).getByRole('row', { name: /DHCP/ }),
  ).toHaveCount(10)

  await field('Last address').fill('192.168.1.199')

  // Even the longest message can be seen whole.
  await button('Add reservation').click()
  await field('MAC address of reservation 1').fill('12')
  await button('Save').click()
  const refusal = page.getByRole('status').filter({ hasText: 'The MAC address of a reservation' })
  await expect(refusal).toBeInViewport({ ratio: 1 })
  await button('Remove reservation 1').click()
  await button('Save').click()
  await expect(page.getByText('The settings have been saved.')).toBeVisible()

  // The computer does not know yet that there are more addresses.
  await button('Secretariat').click()
  await expect(button('Network: No internet access')).toBeVisible()
  await terminal.click()
  await page.keyboard.type('ipconfig /renew')
  await page.keyboard.press('Enter')
  await expect(terminal).toContainText('192.168.1.110')
  await expect(button('Network: Connected')).toBeVisible()
  await button('Back to the room').click()
  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the back button of the browser leads back in the game, not out of it', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const room = page.getByRole('navigation', { name: 'Rooms' }).locator('[aria-current]')
  const list = page.getByRole('button', { name: /^No internet in the secretariat/ })
  const monitor = page.getByRole('dialog', { name: 'PC-02' })
  await startTicket(page, /^No internet in the secretariat/, 'Secretariat')
  await button('Use PC-02').click()
  await expect(monitor).toBeVisible()
  await button('Server room').click()
  await expect(room).toHaveText('Server room')

  await drag(
    page,
    page.getByRole('button', { name: /end 2: loose/ }),
    button('Port 3 of IT-012, link light off'),
  )

  await expect(button('Port 3 of IT-012, link light on')).toBeVisible()
  await page.goBack()
  await expect(room).toHaveText('Secretariat')
  await expect(monitor).toBeVisible()
  await page.goBack()
  await expect(monitor).toBeHidden()
  await expect(room).toHaveText('Secretariat')
  await page.goBack()
  // The player's own computer is still in use, as it was left.
  await expect(list).toContainText('Working on it')
  await page.goForward()
  await expect(room).toHaveText('Secretariat')
  await page.goForward()
  await expect(monitor).toBeVisible()
  // This leaves the computer, which is a step back too.
  await page.keyboard.press('Escape')
  await expect(monitor).toBeHidden()
  await button('Server room').click()
  // The cable has stayed plugged in.
  await expect(button('Port 3 of IT-012, link light on')).toBeVisible()

  // Nothing is saved yet, so the browser asks first. After that, everything begins anew.
  const asked = page.waitForEvent('dialog')
  const reloaded = page.reload()
  const question = await asked
  expect(question.type()).toBe('beforeunload')
  await question.accept()
  await reloaded
  await expect(button('My office')).toHaveAttribute('aria-current', 'location')
  await button('Use PC-04').click()
  await expect(list).toContainText('New')
})

test('the player has to confirm that a ticket begins anew', async ({ page }) => {
  const question = page.getByRole('alertdialog')
  const loose = page.getByRole('button', { name: /end 2: loose/ })
  await startTicket(page, /^No internet in the secretariat/, 'Server room')
  await drag(page, loose, page.getByRole('button', { name: /^Port 3 of IT-012/ }))
  await expect(loose).toBeHidden()
  await page.getByRole('button', { name: 'My office' }).click()
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.keyboard.press('Enter')
  await expect(question).toBeHidden()
  await page.getByRole('button', { name: 'Start over' }).click()
  await question.getByRole('button', { name: 'Start over' }).click()
  await expect(question).toBeHidden()
  await page.getByRole('button', { name: 'Server room' }).click()
  await expect(loose).toBeVisible()
})

test('the player corrects the DNS server of a Linux computer', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const log = page.getByRole('log')
  const nano = page.getByRole('dialog', { name: 'GNU nano' })

  const type = async (command: string): Promise<void> => {
    await page.keyboard.type(command)
    await page.keyboard.press('Enter')
  }

  await startTicket(page, /since the holiday/, 'Open-plan office')
  await button('Use PC-05').click()
  await button('Terminal').click()
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  await type('ping 8.8.8.8')
  await expect(log).toContainText('icmp_seq=2')
  await page.keyboard.press('Control+c')
  await expect(log).toContainText('0% packet loss')
  await type('ping example.com')
  await expect(log).toContainText('Temporary failure in name resolution')

  // Without the right to it, the file cannot be saved.
  await type('nano /etc/resolv.conf')
  await expect(nano).toContainText('unwritable')
  await page.keyboard.press('Control+x')
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  // The Tab key completes the commands and the files.
  await page.keyboard.type('sudo na')
  await page.keyboard.press('Tab')
  await page.keyboard.type('/etc/')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('region')).toContainText('hostname  resolv.conf')
  await page.keyboard.type('r')
  await page.keyboard.press('Tab')

  await expect(page.getByRole('textbox', { name: 'Command' })).toHaveValue(
    'sudo nano /etc/resolv.conf ',
  )

  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Text of' })).toBeFocused()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('nameserver 192.168.1.1')
  await page.keyboard.press('Control+o')
  await page.keyboard.press('Enter')
  await expect(nano).toContainText('Wrote 3 lines')
  await page.keyboard.press('Control+x')
  await expect(button('System menu, network: Connected')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  await type('ping example.com')
  await expect(log).toContainText('64 bytes from 203.0.113.')
  await page.keyboard.press('Control+c')
  await expect(log).toContainText('example.com ping statistics')
  await page.keyboard.press('Control+d')
  await expect(page.getByRole('region')).toBeHidden()
  await button('Terminal').click()
  await expect(log).toBeEmpty()
  await page.keyboard.press('Escape')
  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('there is internet only when the ONT is registered with the provider', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const lamps = page.getByRole('img', { name: /^Lamps of ISP-01/ })
  await startTicket(page, /^No internet in the secretariat/, 'Secretariat')
  await button('Server room').click()
  await expect(lamps).toHaveAccessibleName('Lamps of ISP-01, lit: POWER, PON')

  await drag(page, button('Optical cable, plug: Port PON of ISP-01'), page.locator('.gauge'))

  await expect(lamps).toHaveAccessibleName('Lamps of ISP-01, lit: POWER, LOS')
  await expect(button('Port WAN of IT-013, link light on')).toBeVisible()
  await drag(page, button('Optical cable, plug: loose'), button('Port PON of ISP-01'))
  await expect(page.locator('.ont .blinking')).toBeVisible()

  // The time passes in the other rooms too.
  await button('Open-plan office').click()
  await button('Use PC-01').click()
  await expect(button('Network: No internet access')).toBeVisible()
  await expect(button('Network: Connected')).toBeVisible({ timeout: 9000 })
  await button('Back to the room').click()
  await button('Server room').click()
  await expect(lamps).toHaveAccessibleName('Lamps of ISP-01, lit: POWER, PON')
})

test('the player finds the printer that got a new address, and the waiting page comes out', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })

  const openPrinters = async (computer: string): Promise<void> => {
    await button(`Use ${computer}`).click()
    await button('Start').click()
    await page.keyboard.type('printer')
    await page.keyboard.press('Enter')
  }

  await startTicket(page, /^Nobody can print/, 'Secretariat')
  await expect(button('Use PRN-01')).toContainText('192.168.1.103')
  await openPrinters('PC-02')
  const monitor = page.getByRole('dialog', { name: 'PC-02' })
  await expect(monitor).toContainText('Network printer: Offline')
  await button('Print test page').click()
  await expect(monitor).toContainText('Documents in the print queue: 1')
  await button('Back to the room').click()
  await expect(page.locator('.printed-page')).toBeHidden()

  await button('Use PRN-01').click()
  await button('Network settings').click()
  await page.getByRole('combobox', { name: 'IP assignment' }).selectOption('Manual')
  await field('IP address').fill('192.168.1.30')
  await button('Save').click()
  await button('Back to the room').click()
  await expect(page.locator('.printed-page')).toContainText('PC-02')

  await button('Open-plan office').click()
  await openPrinters('PC-01')
  await expect(page.getByRole('dialog')).toContainText('Network printer: Ready')
  await button('Print test page').click()
  await expect(page.getByRole('dialog')).toContainText('Documents in the print queue: 1')
  await expect(page.getByRole('dialog')).toContainText('Documents in the print queue: 0')
  await button('Back to the room').click()
  await button('Secretariat').click()
  await expect(page.locator('.printed-page').last()).toContainText('PC-01')
  await button('Throw away the printed pages, PC-01 on top').click()
  await expect(page.locator('.printed-page')).toHaveCount(0)
  await closeTicket(page)
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the player sets up a new computer, from the power cable to the printer', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })
  const monitor = page.getByRole('dialog', { name: 'PC-03' })
  await startTicket(page, /^A new computer for the manager/, "Manager's office")

  await button('Power button of PC-03, light off').click()
  await expect(button('Power button of PC-03, light off')).toBeVisible()
  await drag(page, button('Power cable 1, wall plug: loose'), button('Outlet 1 of E4'))
  await drag(page, button('Power cable 1, device plug: loose'), button('Power inlet of PC-03'))
  await drag(page, button('Blue cable, end 1: loose'), button('Port LAN of PC-03, link light off'))
  await drag(page, button('Blue cable, end 2: loose'), button('Port W5 of W5'))
  await button('Power button of PC-03, light off').click()
  await expect(button('Port LAN of PC-03, link light off')).toBeVisible()

  await button('Server room').click()
  await drag(page, button('Green cable, end 1: loose'), button('Port W5 of IT-011'))
  await drag(page, button('Green cable, end 2: loose'), button('Port 4 of IT-012, link light off'))
  await expect(button('Port 4 of IT-012, link light on')).toBeVisible()

  // What has to be set can be read elsewhere in the office.
  await button('My office').click()
  await button('Start').click()
  await page.keyboard.type('cmd')
  await page.keyboard.press('Enter')
  await expect(field('Command')).toBeFocused()
  await page.keyboard.type('ipconfig /all')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText(/DNS Servers[ .]*: 192\.168\.1\.1/)
  await button('Start').click()
  await button('Web Browser').click()
  await page.keyboard.type('192.168.1.1')
  await page.keyboard.press('Enter')
  const devices = page.getByRole('table', { name: 'Devices' })
  await expect(devices).toContainText('192.168.1.24')
  await expect(devices).not.toContainText('192.168.1.23')
  await button('Secretariat').click()
  await expect(button('Use PRN-01')).toContainText('192.168.1.30')

  await button("Manager's office").click()
  await expect(button('Port LAN of PC-03, link light on')).toBeVisible()
  await button('Use PC-03').click()
  await button('Network: No internet access').click()
  await button('Network and internet settings').click()
  await page.getByRole('button', { name: /^Ethernet/ }).click()
  await expect(monitor).toContainText('169.254.')
  await button('Edit IP assignment').click()
  await page.getByRole('combobox', { name: 'IP assignment' }).selectOption('Manual')
  await field('IP address').fill('192.168.1.23')
  await field('Subnet mask').fill('255.255.255.0')
  await field('Gateway').fill('192.168.1.1')
  await field('Preferred DNS').fill('192.168.1.1')
  await button('Save').click()
  await expect(button('Network: Connected')).toBeVisible()

  // The internet alone is not enough.
  await button('Back to the room').click()
  await closeTicket(page)
  await expect(page.getByRole('status')).toContainText('still there')
  await button('Use PC-03').click()
  await button('Start').click()
  await page.keyboard.type('printer')
  await page.keyboard.press('Enter')
  await button('Add a printer').click()
  await field('IP address of the printer').fill('192.168.1.30')
  await button('Save').click()
  await expect(monitor).toContainText('Network printer: Ready')
  await button('Print test page').click()
  await button('Secretariat').click()
  await expect(page.locator('.printed-page')).toContainText('PC-03')
  await button('Done').click()
  await expect(page.getByRole('dialog', { name: 'PC-04' })).toContainText('Fixed!')
})

test('the game can be switched to Hungarian', async ({ page }) => {
  await page.getByRole('button', { name: 'Language: English' }).click()
  await page.getByRole('button', { name: 'Magyar' }).click()
  await page.getByRole('button', { name: 'PC-04 használata' }).click()
  await page.getByRole('button', { name: /^Nincs internet a titkárságon/ }).click()
  await expect(page.getByRole('heading', { name: 'Nincs internet a titkárságon' })).toBeVisible()
  await page.getByRole('button', { name: 'Elkezdem' }).click()
  const monitor = page.getByRole('dialog', { name: 'PC-04' })
  await expect(monitor.getByRole('button', { name: 'Kész' })).toBeVisible()
})

test('the player connects a laptop to the switch, first with Windows and then with Linux', async ({
  page,
}) => {
  // The laptop starts twice, each time as slowly as the player sees it.
  test.setTimeout(45_000)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })
  const laptop = page.getByRole('dialog', { name: 'NB-01' })
  await startTicket(page, /computer was brought back/, 'Secretariat')
  await button('Server room').click()
  await button('Tools').click()
  await button('Admin laptop, NB-01: take out').click()
  await button('Spare UTP cable: take out').click()
  await button('Tools').click()

  // It can be moved by its screen, which is not pressed by that.
  const screen = button('Use NB-01')
  const before = await centre(screen)
  await page.mouse.move(before.x, before.y)
  await page.mouse.down()
  await page.mouse.move(before.x - 40, before.y - 60, { steps: 4 })
  await page.mouse.up()
  await expect(laptop).toBeHidden()
  const after = await centre(screen)
  expect(Math.abs(after.x - before.x + 40)).toBeLessThan(2)
  expect(Math.abs(after.y - before.y + 60)).toBeLessThan(2)
  await expectPictureInGlass(page)

  const plug = (end: number) => page.getByRole('button', { name: `Spare UTP cable, end ${end}` })
  await drag(page, plug(1), page.getByRole('button', { name: /^Port LAN of NB-01/ }))
  await drag(page, plug(2), page.getByRole('button', { name: /^Port 6 of IT-012/ }))
  await button('Power button of NB-01, light off').click()
  await expect(button('Port 6 of IT-012, link light on')).toBeVisible()

  await screen.click()
  await expect(laptop).toContainText(/Windows will be started automatically in \d+ seconds/)
  const selected = laptop.getByRole('option', { selected: true })
  await expect(selected).toHaveText('Windows')
  // A click does nothing, and the keyboard still works after it.
  await laptop.getByRole('option', { name: 'Linux' }).click()
  await expect(selected).toHaveText('Windows')
  await page.keyboard.press('ArrowDown')
  await expect(selected).toHaveText('Linux')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')

  // The router of this office gives no addresses.
  await button('Network: No internet access').click()
  await button('Network and internet settings').click()
  await page.getByRole('button', { name: /^Ethernet/ }).click()
  await expect(laptop).toContainText('169.254.')
  await button('Edit IP assignment').click()
  await page.getByRole('combobox', { name: 'IP assignment' }).selectOption('Manual')
  await field('IP address').fill('192.168.1.50')
  await field('Subnet mask').fill('255.255.255.0')
  await field('Gateway').fill('192.168.1.1')
  await button('Save').click()
  await button('Start').click()
  await button('Web Browser').click()
  await page.keyboard.type('192.168.1.1')
  await page.keyboard.press('Enter')
  await expect(field('Last address')).toBeVisible()

  await button('Start').click()
  await button('Power').click()
  await button('Restart').click()
  await expect(selected).toHaveText('Windows')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await button('Terminal').click()
  await page.keyboard.type('sudo ip address add 192.168.1.51/24 dev eth0')
  await page.keyboard.press('Enter')
  await page.keyboard.type('ping -c 4 192.168.1.1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('4 packets transmitted, 4 received')
})

test('the player takes the laptop out behind the rack and drops it back into the bag', async ({
  page,
}) => {
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await startTicket(page, /computer was brought back/, 'Secretariat')
  await button('Server room').click()
  await button('Rear of the rack').click()
  await button('Tools').click()
  await button('Admin laptop, NB-01: take out').click()
  await button('Tools').click()
  const screen = button('Use NB-01')
  await expect(screen).toBeVisible()

  const from = await centre(screen)
  const bag = page.locator('[data-drawer="tools"]')
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x - 100, from.y, { steps: 4 })
  await expect(bag).toHaveClass(/open/)
  const to = await centre(button('Admin laptop, NB-01: put away'))

  // Held by its screen, it must not hide the bag below it, wherever it is moved.
  for (const step of [0, 4, 8, 12, 16]) {
    await page.mouse.move(to.x, to.y + step)
    await expect(bag).toHaveClass(/receiving/)
  }

  await page.mouse.up()
  await expect(screen).toBeHidden()
  await expect(button('Admin laptop, NB-01: take out')).toBeVisible()
})

test('the tip comes by itself at first, and goes away with a click anywhere else', async ({
  page,
}) => {
  const tip = page.getByRole('note')
  await expect(tip).toContainText('tickets are waiting')
  await page.locator('.window-frame').first().click()
  await expect(tip).toBeHidden()

  await page.getByRole('button', { name: 'Tip', exact: true }).click()
  await expect(tip).toBeVisible()
  await tip.click()
  await expect(tip).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(tip).toBeHidden()

  // The same click that puts a card away already uses what is behind it.
  await page.getByRole('button', { name: 'Call the technician' }).click()
  await expect(page.getByRole('form')).toBeVisible()
  await page.getByRole('button', { name: 'Toolbox and laptop bag' }).click()
  await expect(page.getByRole('form')).toBeHidden()
  const tools = page.locator('[data-drawer="tools"]')
  await expect(tools).toHaveClass(/open/)
  await expect(page.getByRole('button', { name: 'Admin laptop, NB-01: take out' })).toBeVisible()
  await page.locator('.window-frame').first().click()
  await expect(tools).not.toHaveClass(/open/)
})
