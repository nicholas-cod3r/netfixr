import type { Scenario } from '@netfixr/engine'
import { z } from 'zod'

const id = z.string().min(1)
const portRef = z.strictObject({ deviceId: id, portId: id })
const cableEnd = portRef.nullable()

const scenarioShape = z.strictObject({
  id,
  version: z.int().positive(),
  startRoomId: id,
  rooms: z.array(z.strictObject({ id })).min(1),
  devices: z.array(
    z.strictObject({
      id,
      kind: z.enum(['workstation', 'wallSocket', 'patchPanel', 'switch', 'router']),
      roomId: id,
      label: z.string().min(1),
      ports: z.array(
        z.strictObject({
          id,
          label: z.string().min(1),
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
    }),
  ),
  cables: z.array(
    z.strictObject({
      id,
      kind: z.enum(['patch', 'fixed']),
      roomId: id.optional(),
      ends: z.tuple([cableEnd, cableEnd]),
    }),
  ),
  goals: z
    .array(z.strictObject({ type: z.literal('canReach'), deviceId: id, target: z.ipv4() }))
    .min(1),
}) satisfies z.ZodType<Scenario>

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
    if (cable.kind === 'patch') {
      requireRoom(cable.roomId, cable.id)
    }

    for (const end of cable.ends) {
      if (end === null) {
        continue
      }

      const device = devices.get(end.deviceId)
      const name = `${end.deviceId}/${end.portId}`

      if (!device?.ports.some((port) => port.id === end.portId)) {
        errors.push(`${cable.id}: unknown port ${name}`)
      } else if (cable.kind === 'patch' && device.roomId !== cable.roomId) {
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

export const scenarioSchema = scenarioShape.superRefine((scenario, context) => {
  for (const message of findReferenceErrors(scenario)) {
    context.addIssue({ code: 'custom', message })
  }
})

export const ticketTextSchema = z.strictObject({
  title: z.string().min(1),
  description: z.string().min(1),
  briefing: z.string().min(1),
  rooms: z.record(z.string(), z.string().min(1)),
})

export type TicketText = z.infer<typeof ticketTextSchema>
