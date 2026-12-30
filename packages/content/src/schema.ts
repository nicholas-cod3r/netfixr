import { connectorFor, connectorOf, type Scenario } from '@netfixr/engine'
import { z } from 'zod'

const id = z.string().min(1)
const portRef = z.strictObject({ deviceId: id, portId: id })
const cableEnd = portRef.nullable()

const cableEnds = z.tuple([cableEnd, cableEnd])

/** The office as it is when everything works. Tickets start from it and break something. */
export const officeSchema = z.strictObject({
  rooms: z.array(z.strictObject({ id })).min(1),
  devices: z.array(
    z.strictObject({
      id,
      kind: z.enum([
        'workstation',
        'wallSocket',
        'patchPanel',
        'switch',
        'router',
        'powerOutlet',
        'powerStrip',
        'ups',
      ]),
      roomId: id,
      label: z.string().min(1),
      ports: z.array(
        z.strictObject({
          id,
          label: z.string().min(1),
          connector: z.enum(['rj45', 'inlet', 'captive', 'schuko', 'c13']).optional(),
          through: id.optional(),
          concealed: z.boolean().optional(),
        }),
      ),
      network: z
        .strictObject({
          ip: z.ipv4(),
          prefix: z.int().min(1).max(32),
          gateway: z.ipv4().optional(),
        })
        .optional(),
      internetUplink: z.boolean().optional(),
      on: z.boolean().optional(),
    }),
  ),
  cables: z.array(
    z.strictObject({
      id,
      kind: z.enum(['patch', 'power', 'cord', 'fixed']),
      roomId: id.optional(),
      ends: cableEnds,
    }),
  ),
})

const ticketSchema = z.strictObject({
  id,
  /** Raise it whenever the ticket or its office changes, so that old saves are recognised. */
  version: z.int().positive(),
  level: z.int().positive(),
  startRoomId: id,
  /** The cables that are plugged in differently than in the working office. */
  cables: z.array(z.strictObject({ id, ends: cableEnds })),
  goals: z
    .array(z.strictObject({ type: z.literal('canReach'), deviceId: id, target: z.ipv4() }))
    .min(1),
})

const duplicates = (values: readonly string[]): string[] =>
  values.filter((value, index) => values.indexOf(value) !== index)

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

  requireRoom(scenario.startRoomId, 'startRoomId')

  for (const device of scenario.devices) {
    requireRoom(device.roomId, device.id)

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
    if (cable.kind !== 'fixed') {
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

  for (const goal of scenario.goals) {
    if (!devices.has(goal.deviceId)) {
      errors.push(`goal: unknown device ${goal.deviceId}`)
    }
  }

  return errors
}

export interface TicketData {
  readonly level: number
  readonly scenario: Scenario
}

/** Puts the working office and the fault of the ticket together. */
export const buildTicket = (office: unknown, ticket: unknown): TicketData => {
  const { rooms, devices, cables } = officeSchema.parse(office)
  const { level, cables: changes, ...rest } = ticketSchema.parse(ticket)

  const scenario: Scenario = {
    ...rest,
    rooms,
    devices,
    cables: cables.map((cable) => ({
      ...cable,
      ends: changes.find((change) => change.id === cable.id)?.ends ?? cable.ends,
    })),
  }

  const errors = [
    ...changes
      .filter((change) => !cables.some((cable) => cable.id === change.id))
      .map((change) => `change of unknown cable ${change.id}`),
    ...findReferenceErrors(scenario),
  ]

  if (errors.length > 0) {
    throw new Error(`${scenario.id}: ${errors.join('; ')}`)
  }

  return { level, scenario }
}

export const officeTextSchema = z.strictObject({
  rooms: z.record(z.string(), z.string().min(1)),
})

export const ticketTextSchema = z.strictObject({
  title: z.string().min(1),
  description: z.string().min(1),
  briefing: z.string().min(1),
})

export type TicketText = z.infer<typeof ticketTextSchema> & z.infer<typeof officeTextSchema>
