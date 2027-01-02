import { SOLVED, type Scenario } from '@netfixr/engine'
import { z } from 'zod'
import { sharedIdOf } from './schema.ts'

const sentences = z.string().min(1)

/** The way to go, and then the exact values, unless there is nothing more to say. */
const hintSchema = z.array(sentences).min(1).max(2)

const officeTextSchema = z.strictObject({
  /** Besides the name itself, the forms of it that the texts need. Each language has its own. */
  rooms: z.record(z.string(), z.object({ name: sentences }).catchall(sentences)),
  /** Tips that suit every ticket, by the type of the condition. `{device}` is what it is about. */
  hints: z.object({ [SOLVED]: hintSchema }).catchall(hintSchema),
})

const ticketTextSchema = z.strictObject({
  title: sentences,
  /** What the user writes. */
  description: sentences,
  /** What the user does not write, but the player has to know. */
  briefing: sentences,
  /** Help for those who are stuck, shown only on request, by the id of the step. */
  hints: z.record(z.string(), hintSchema),
})

export type TicketText = z.infer<typeof ticketTextSchema>

export const readRoomNames = (officeText: unknown): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Object.entries(officeTextSchema.parse(officeText).rooms).map(([id, { name }]) => [id, name]),
  )

const startsSentence = (before: string): boolean => /(^|[.!?]["”]?\s)["„]?$/.test(before)

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Makes the finished texts of a ticket. The files only refer to rooms and devices, so that these can be
 * renamed in one place: `{server-room.in}` is a form of the name of a room, and `{pc-01}` is what is
 * written on a device.
 */
export const buildText = (
  { id, devices, hints }: Scenario,
  locale: string,
  officeText: unknown,
  ticketText: unknown,
): TicketText => {
  const office = officeTextSchema.parse(officeText)
  const ticket = ticketTextSchema.parse(ticketText)
  const errors: string[] = []

  const labels = devices.map((device) => [device.id, device.label] as const)

  const forms = Object.entries(office.rooms).flatMap(([roomId, room]) =>
    Object.entries(room).map(([form, name]) => [`${roomId}.${form}`, name] as const),
  )

  const names = new Map([...labels, ...forms])

  const fill = (text: string, device?: string): string =>
    text.replace(/\{([^{}]*)\}/g, (whole, reference: string, offset: number) => {
      const name = reference === 'device' ? device : names.get(reference)

      if (name === undefined) {
        errors.push(`unknown name ${whole}`)
        return whole
      }

      return startsSentence(text.slice(0, offset)) ? capitalise(name) : name
    })

  const texts = new Map(
    Object.entries(ticket.hints).map(([key, levels]) => [key, levels.map((text) => fill(text))]),
  )

  for (const key of texts.keys()) {
    if (!hints.some((step) => step.id === key)) {
      errors.push(`text for the unknown hint ${key}`)
    }
  }

  for (const step of hints) {
    const condition = step.until[0]!

    if (step.id === sharedIdOf(condition)) {
      const device = 'deviceId' in condition ? names.get(condition.deviceId) : undefined
      const levels = office.hints[condition.type]
      texts.set(step.id, levels?.map((text) => fill(text, device)) ?? [])
    }

    if (!texts.get(step.id)?.length) {
      errors.push(`no text for the hint ${step.id}`)
    }
  }

  texts.set(
    SOLVED,
    office.hints[SOLVED].map((text) => fill(text)),
  )

  const text: TicketText = {
    title: fill(ticket.title),
    description: fill(ticket.description),
    briefing: fill(ticket.briefing),
    // In the order of the steps.
    hints: Object.fromEntries(
      [...hints.map((step) => step.id), SOLVED].map((key) => [key, texts.get(key)!]),
    ),
  }

  if (errors.length > 0) {
    throw new Error(`${id} (${locale}): ${errors.join('; ')}`)
  }

  return text
}
