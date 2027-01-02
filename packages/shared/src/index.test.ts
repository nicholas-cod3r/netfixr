import { describe, expect, it } from 'vitest'
import { commandSchema, saveGameSchema, visibleStateSchema } from './index.ts'

const port = { deviceId: 'switch', portId: '1' }

describe('commandSchema', () => {
  it.each([
    { type: 'move', roomId: 'office' },
    { type: 'plugCable', cableId: 'c', end: 0, port },
    { type: 'unplugCable', cableId: 'c', end: 1 },
    { type: 'pressPower', deviceId: 'pc' },
    { type: 'runTerminal', deviceId: 'pc', input: '' },
    { type: 'shutDown', deviceId: 'pc' },
    { type: 'restart', deviceId: 'pc' },
    { type: 'startSystem', deviceId: 'pc', system: 'linux' },
    { type: 'interrupt', deviceId: 'pc' },
    { type: 'saveFile', deviceId: 'pc', text: '' },
    { type: 'closeEditor', deviceId: 'pc' },
    {
      type: 'configureNetwork',
      deviceId: 'pc',
      automatic: false,
      ip: '1.2.3.4',
      mask: '',
      gateway: '',
      preferredDns: '',
      alternateDns: '',
    },
    { type: 'configurePrinter', deviceId: 'pc', address: '192.168.1.30' },
    { type: 'removePrinter', deviceId: 'pc' },
    { type: 'printTestPage', deviceId: 'pc' },
    { type: 'discardPages', deviceId: 'printer' },
    { type: 'browse', deviceId: 'pc', address: '192.168.1.1' },
    {
      type: 'configureRouter',
      deviceId: 'pc',
      ip: '1.2.3.4',
      mask: '',
      dhcp: true,
      first: '',
      last: '',
      reservations: [{ mac: '', ip: '' }],
    },
    { type: 'advanceOnt', deviceId: 'ont', phase: 'starting' },
    { type: 'advancePing', deviceId: 'pc', phase: 'nextPacket', sent: 1 },
    { type: 'advancePrinting', deviceId: 'pc', phase: 'sendingPage', printed: 0 },
    { type: 'finishWarmUp', deviceId: 'printer', phase: 'warmingUp', starts: 1 },
    { type: 'placeTool', toolId: 'tester' },
    { type: 'packTool', toolId: 'tester' },
    { type: 'callTechnician', port, fault: 'brokenWire' },
    { type: 'askHint', level: 2 },
  ])('accepts $type', (command) => expect(commandSchema.parse(command)).toEqual(command))

  it.each([
    ['an unknown type', { type: 'solve' }],
    ['a missing field', { type: 'move' }],
    ['an extra field', { type: 'move', roomId: 'office', admin: true }],
    ['a third cable end', { type: 'unplugCable', cableId: 'c', end: 2 }],
    ['oversized input', { type: 'runTerminal', deviceId: 'pc', input: 'x'.repeat(501) }],
    [
      'an oversized address',
      {
        type: 'configureNetwork',
        deviceId: 'pc',
        automatic: false,
        ip: '1'.repeat(51),
        mask: '',
        gateway: '',
        preferredDns: '',
        alternateDns: '',
      },
    ],
    ['an oversized file', { type: 'saveFile', deviceId: 'pc', text: 'x'.repeat(5001) }],
    ['an unknown fault', { type: 'callTechnician', port, fault: 'any' }],
    ['a third level of a tip', { type: 'askHint', level: 3 }],
    ['nothing', null],
  ])('rejects %s', (_name, value) => expect(commandSchema.safeParse(value).success).toBe(false))
})

describe('visibleStateSchema', () => {
  const view = {
    rooms: [{ id: 'a' }],
    currentRoomId: 'a',
    devices: [],
    cables: [
      { id: 'c', kind: 'patch', ends: [port, null] },
      { id: 's', kind: 'patch', spare: true, ends: [null, null] },
    ],
    tools: [
      { id: 't', kind: 'testerMain', label: 'MASTER', roomId: null },
      { id: 's', kind: 'patchCable', label: null, roomId: 'a' },
    ],
    waiting: [
      { deviceId: 'ont', phase: 'registering' },
      { deviceId: 'pc', phase: 'noAnswer', sent: 0 },
      { deviceId: 'pc', phase: 'sendingPage', printed: 3 },
      { deviceId: 'printer', phase: 'warmingUp', starts: 1 },
    ],
  }

  it('accepts a view', () => expect(visibleStateSchema.parse(view)).toEqual(view))

  it('accepts a tip', () => {
    const told = { ...view, hint: { stepId: 'isRunning:pc', level: 1 } }
    expect(visibleStateSchema.parse(told)).toEqual(told)
  })

  it('accepts the printer of a computer, and the pages on a printer', () => {
    const device = { ports: [], powerLight: 'on', powerButton: true, rocker: null }

    const network = {
      mac: '',
      automatic: false,
      ip: '',
      mask: '',
      gateway: '',
      dns: [],
      status: 'connected',
    }

    const desktop = {
      system: 'windows',
      terminal: { entries: [], prompt: '' },
      network,
      printer: { address: '192.168.1.30', status: 'offline', waiting: 2 },
      starts: 0,
    }

    const office = {
      ...view,
      devices: [
        { ...device, id: 'pc', kind: 'workstation', label: 'PC', desktop },
        { ...device, id: 'printer', kind: 'printer', label: 'PRN', printedPages: ['PC'] },
      ],
    }

    expect(visibleStateSchema.parse(office)).toEqual(office)
  })

  it('rejects leaked hidden state', () =>
    expect(visibleStateSchema.safeParse({ ...view, goals: [] }).success).toBe(false))
})

describe('saveGameSchema', () => {
  it('checks every command in the log', () => {
    const save = {
      engineVersion: 1,
      scenarioId: 's',
      scenarioVersion: 1,
      officeVersion: 1,
      seed: 1,
      log: [{ type: 'move', roomId: 'a' }],
    }

    expect(saveGameSchema.safeParse(save).success).toBe(true)
    expect(saveGameSchema.safeParse({ ...save, log: [{ type: 'cheat' }] }).success).toBe(false)
  })
})
