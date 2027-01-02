import {
  connectorFor,
  connectorOf,
  isComputer,
  isTool,
  SOLVED,
  type Condition,
  type Scenario,
} from '@netfixr/engine'
import { z } from 'zod'

const id = z.string().min(1)
const portRef = z.strictObject({ deviceId: id, portId: id })
const cableEnd = portRef.nullable()

const cableEnds = z.tuple([cableEnd, cableEnd])

const networkSchema = z.strictObject({
  ip: z.ipv4(),
  prefix: z.int().min(1).max(32),
  gateway: z.ipv4().optional(),
  dns: z.array(z.ipv4()).optional(),
})

const systemSchema = z.enum(['windows', 'linux'])

const macSchema = z.string().regex(/^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/)

const routerSchema = z.strictObject({
  internetIp: z.ipv4(),
  dhcp: z.strictObject({ enabled: z.boolean(), first: z.ipv4(), last: z.ipv4() }),
  reservations: z.array(z.strictObject({ mac: macSchema, ip: z.ipv4() })).default([]),
  /** Those that were given before the ticket. The devices need not belong to the office. */
  leases: z
    .array(z.strictObject({ mac: macSchema, name: z.string().min(1), ip: z.ipv4() }))
    .default([]),
})

const printerSchema = z.strictObject({ address: z.ipv4() })

/** The office as it is when everything works. Tickets start from it and break something. */
export const officeSchema = z.strictObject({
  /** Raise it whenever the office changes, so that old saves of all its tickets are recognised. */
  version: z.int().positive(),
  /** The player's own room, where every game begins, and the computer there that has the tickets. */
  home: z.strictObject({ roomId: id, computerId: id }),
  rooms: z.array(z.strictObject({ id })).min(1),
  devices: z.array(
    z.strictObject({
      id,
      kind: z.enum([
        'workstation',
        'laptop',
        'wallSocket',
        'patchPanel',
        'switch',
        'router',
        'fibreEntry',
        'ont',
        'printer',
        'powerOutlet',
        'powerStrip',
        'ups',
        'testerMain',
        'testerRemote',
      ]),
      roomId: id.optional(),
      label: z.string().min(1),
      sticker: z.string().min(1).optional(),
      ports: z.array(
        z.strictObject({
          id,
          label: z.string().min(1),
          connector: z.enum(['rj45', 'sc', 'inlet', 'captive', 'schuko', 'c13']).optional(),
          through: id.optional(),
          concealed: z.boolean().optional(),
          wan: z.boolean().optional(),
        }),
      ),
      system: systemSchema.optional(),
      otherSystem: z
        .strictObject({
          system: systemSchema,
          network: networkSchema.optional(),
          automatic: z.boolean().optional(),
          printer: printerSchema.optional(),
        })
        .optional(),
      network: networkSchema.optional(),
      mac: macSchema.optional(),
      automatic: z.boolean().optional(),
      printer: printerSchema.optional(),
      router: routerSchema.optional(),
      on: z.boolean().optional(),
    }),
  ),
  cables: z.array(
    z.strictObject({
      id,
      kind: z.enum(['patch', 'fibre', 'power', 'cord', 'fixed']),
      roomId: id.optional(),
      spare: z.boolean().optional(),
      ends: cableEnds,
    }),
  ),
})

const goalSchemas = [
  z.strictObject({ type: z.literal('isRunning'), deviceId: id }),
  z.strictObject({
    type: z.literal('canReach'),
    deviceId: id,
    target: z.ipv4().or(z.hostname()),
  }),
  z.strictObject({ type: z.literal('canPrint'), deviceId: id, printerId: id }),
] as const

const conditionSchema = z.discriminatedUnion('type', [
  ...goalSchemas,
  z.strictObject({ type: z.literal('hasPower'), deviceId: id }),
  z.strictObject({ type: z.literal('hasLink'), deviceId: id }),
  z.strictObject({ type: z.literal('isConnected'), deviceId: id, portId: id }),
  z.strictObject({ type: z.literal('isSound'), cableId: id }),
  z.strictObject({ type: z.literal('isOnline'), deviceId: id }),
  z.strictObject({ type: z.literal('isOpen'), deviceId: id }),
  z.strictObject({ type: z.literal('isEditing'), deviceId: id, path: z.string().startsWith('/') }),
  z.strictObject({ type: z.literal('hasCurrentAddress'), deviceId: id }),
])

/**
 * Something that the player has to do. Without an id it has a single condition, for which the office has
 * a tip that suits every ticket.
 */
const hintSchema = z
  .strictObject({ id: id.optional(), until: z.array(conditionSchema).min(1) })
  .refine((step) => step.id !== undefined || step.until.length === 1, 'a hint needs an id')

const ticketSchema = z.strictObject({
  id,
  /** Raise it whenever the ticket changes, so that old saves are recognised. The office has its own. */
  version: z.int().positive(),
  level: z.int().positive(),
  /** Where the user is who needs help. */
  roomId: id,
  /** The cables that are damaged or plugged in differently than in the working office. */
  cables: z
    .array(
      z.strictObject({
        id,
        ends: cableEnds.optional(),
        brokenWires: z.array(z.int().min(1).max(8)).min(1).optional(),
      }),
    )
    .default([]),
  /** The devices that have other settings than in the working office. */
  devices: z
    .array(
      z.strictObject({
        id,
        network: networkSchema.optional(),
        automatic: z.boolean().optional(),
        /** Null for a computer to which none has been added yet. */
        printer: printerSchema
          .nullable()
          .transform((printer) => printer ?? undefined)
          .optional(),
        router: routerSchema.optional(),
      }),
    )
    .default([]),
  goals: z.array(z.discriminatedUnion('type', goalSchemas)).min(1),
  /** In the order in which the player should do them. */
  hints: z.array(hintSchema).min(1),
})

const duplicates = (values: readonly string[]): string[] =>
  values.filter((value, index) => values.indexOf(value) !== index)

/** The schema puts the fields in the same order, however they are written. */
const isSame = (a: Condition, b: Condition): boolean => JSON.stringify(a) === JSON.stringify(b)

/** The id of a step that has none of its own, because its text comes from the office. */
export const sharedIdOf = (condition: Condition): string =>
  `${condition.type}:${condition.type === 'isSound' ? condition.cableId : condition.deviceId}`

/** Without these there could be a moment when the game has nothing to say, or something wrong. */
const findHintErrors = ({ goals, hints }: Scenario): readonly string[] => [
  ...duplicates(hints.map(({ id }) => id)).map((value) => `duplicate hint ${value}`),
  ...(hints.some(({ id }) => id === SOLVED) ? [`hint ${SOLVED}: this id is reserved`] : []),
  ...goals
    .filter((goal) => !hints.some(({ until }) => until.length === 1 && isSame(until[0]!, goal)))
    .map((goal) => `goal ${goal.type} ${goal.deviceId}: no hint is for this alone`),
]

/** Mistakes that a ticket author can easily make and that the engine would silently misinterpret. */
export const findReferenceErrors = (scenario: Scenario): string[] => {
  const errors: string[] = []
  const rooms = new Set(scenario.rooms.map((room) => room.id))
  const devices = new Map(scenario.devices.map((device) => [device.id, device]))

  const requireRoom = (roomId: string | undefined, user: string): void => {
    if (roomId === undefined || !rooms.has(roomId)) {
      errors.push(`${user}: unknown room ${roomId}`)
    }
  }

  for (const value of duplicates(scenario.rooms.map((room) => room.id))) {
    errors.push(`duplicate room ${value}`)
  }

  for (const value of duplicates(scenario.devices.map((device) => device.id))) {
    errors.push(`duplicate device ${value}`)
  }

  for (const value of duplicates(scenario.cables.map((cable) => cable.id))) {
    errors.push(`duplicate cable ${value}`)
  }

  for (const value of duplicates(scenario.devices.flatMap(({ mac }) => mac ?? []))) {
    errors.push(`duplicate MAC address ${value}`)
  }

  requireRoom(scenario.startRoomId, 'startRoomId')

  for (const device of scenario.devices) {
    // Tools without a room are in the player's bag.
    if (device.roomId !== undefined || !isTool(device)) {
      requireRoom(device.roomId, device.id)
    }

    if (device.mac === undefined && (isComputer(device) || device.kind === 'printer')) {
      errors.push(`${device.id}: a MAC address is missing`)
    }

    for (const value of duplicates(device.ports.map((port) => port.id))) {
      errors.push(`${device.id}: duplicate port ${value}`)
    }

    for (const port of device.ports) {
      if (port.through === undefined) {
        continue
      }

      const other = device.ports.find((item) => item.id === port.through)

      if (other === port || other?.through !== port.id) {
        errors.push(`${device.id}/${port.id}: through must be mutual between two ports`)
      }
    }
  }

  const usedPorts: string[] = []

  for (const cable of scenario.cables) {
    if (cable.spare && cable.kind !== 'patch') {
      errors.push(`${cable.id}: only a patch cable can be spare`)
    }

    // A spare cable without a room is in the player's bag.
    if (cable.kind !== 'fixed' && (cable.roomId !== undefined || !cable.spare)) {
      requireRoom(cable.roomId, cable.id)
    }

    for (const index of [0, 1] as const) {
      const end = cable.ends[index]

      if (end === null) {
        if (connectorFor(cable.kind, index) === 'captive') {
          errors.push(`${cable.id}: must be attached to its device`)
        }

        continue
      }

      const device = devices.get(end.deviceId)
      const name = `${end.deviceId}/${end.portId}`

      const port = device?.ports.find((item) => item.id === end.portId)

      if (!device || !port) {
        errors.push(`${cable.id}: unknown port ${name}`)
      } else if (connectorOf(port) !== connectorFor(cable.kind, index)) {
        errors.push(`${cable.id}: does not fit into ${name}`)
      } else if (cable.kind !== 'fixed' && device.roomId !== cable.roomId) {
        errors.push(`${cable.id}: ${name} is in another room`)
      }

      usedPorts.push(name)
    }
  }

  for (const value of duplicates(usedPorts)) {
    errors.push(`port ${value} has more than one cable`)
  }

  const requireKnown = (user: string, condition: Condition): void => {
    if (condition.type === 'isSound') {
      if (!scenario.cables.some((cable) => cable.id === condition.cableId)) {
        errors.push(`${user}: unknown cable ${condition.cableId}`)
      }

      return
    }

    const { deviceId } = condition
    const used = condition.type === 'canPrint' ? [deviceId, condition.printerId] : [deviceId]
    const unknown = used.filter((item) => !devices.has(item))
    errors.push(...unknown.map((item) => `${user}: unknown device ${item}`))

    if (
      condition.type === 'isConnected' &&
      devices.get(deviceId)?.ports.every((port) => port.id !== condition.portId)
    ) {
      errors.push(`${user}: unknown port ${deviceId}/${condition.portId}`)
    }
  }

  for (const goal of scenario.goals) {
    requireKnown('goal', goal)
  }

  for (const hint of scenario.hints) {
    for (const condition of hint.until) {
      requireKnown(`hint ${hint.id}`, condition)
    }
  }

  return [...errors, ...findHintErrors(scenario)]
}

export interface TicketData {
  readonly level: number
  /** Where the user is who needs help. */
  readonly roomId: string
  readonly scenario: Scenario
}

interface Item {
  readonly id: string
}

/** Overwrites what the ticket changes in the items of the office. */
const change = <T extends Item>(items: readonly T[], changes: readonly Item[]): readonly T[] =>
  items.map((item) => ({ ...item, ...changes.find(({ id }) => id === item.id) }))

const findUnknown = (items: readonly Item[], changes: readonly Item[]): readonly string[] =>
  changes.map(({ id }) => id).filter((id) => !items.some((item) => item.id === id))

type Office = z.infer<typeof officeSchema>

const findHomeErrors = ({ home, devices }: Office): readonly string[] =>
  devices.some(
    ({ id, kind, roomId }) =>
      id === home.computerId && kind === 'workstation' && roomId === home.roomId,
  )
    ? []
    : [`home: ${home.computerId} is not a workstation in ${home.roomId}`]

const requireNoErrors = (scenario: Scenario, errors: readonly string[]): void => {
  if (errors.length > 0) {
    throw new Error(`${scenario.id}: ${errors.join('; ')}`)
  }
}

/** The working office without any ticket, in which the player can look around. */
export const buildIdle = (office: unknown): Scenario => {
  const working = officeSchema.parse(office)

  const scenario: Scenario = {
    id: 'no-ticket',
    version: 1,
    officeVersion: working.version,
    startRoomId: working.home.roomId,
    rooms: working.rooms,
    devices: working.devices,
    cables: working.cables,
    goals: [],
    hints: [],
  }

  requireNoErrors(scenario, [...findHomeErrors(working), ...findReferenceErrors(scenario)])
  return scenario
}

/** Puts the working office and the fault of the ticket together. */
export const buildTicket = (office: unknown, ticket: unknown): TicketData => {
  const working = officeSchema.parse(office)
  const { level, roomId, cables, devices, hints, ...rest } = ticketSchema.parse(ticket)

  const scenario: Scenario = {
    ...rest,
    officeVersion: working.version,
    startRoomId: working.home.roomId,
    rooms: working.rooms,
    devices: change(working.devices, devices),
    cables: change(working.cables, cables),
    hints: hints.map(({ id, until }) => ({ id: id ?? sharedIdOf(until[0]!), until })),
  }

  requireNoErrors(scenario, [
    ...findUnknown(working.cables, cables).map((name) => `change of unknown cable ${name}`),
    ...findUnknown(working.devices, devices).map((name) => `change of unknown device ${name}`),
    ...(working.rooms.some(({ id }) => id === roomId) ? [] : [`roomId: unknown room ${roomId}`]),
    ...findReferenceErrors(scenario),
  ])

  return { level, roomId, scenario }
}
