import { tickets } from '@netfixr/content'
import { describe, expect, it } from 'vitest'
import { lookOf } from './room-look.ts'

describe('lookOf', () => {
  it('gives every room of the game a wall colour of its own', () => {
    const rooms = new Set(tickets.flatMap((ticket) => ticket.scenario.rooms.map((room) => room.id)))
    const walls = [...rooms, 'an unknown room'].map((roomId) => lookOf(roomId).wall)
    expect(new Set(walls).size).toBe(walls.length)
  })
})
