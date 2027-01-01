import type { DeskPlace } from './layout.ts'

/** What makes a room recognisable. Purely decorative: nothing here affects the game. */
export interface RoomLook {
  readonly wall: string
  readonly windowX: number
  readonly desk: DeskPlace
  readonly decor: 'archive' | 'whiteboard' | 'bookcase' | 'workshop' | 'none'
}

const defaultLook: RoomLook = { wall: '#e3e9ee', windowX: 690, desk: 'left', decor: 'none' }

const looks: ReadonlyMap<string, RoomLook> = new Map([
  ['it-office', { wall: '#d9e6ea', windowX: 700, desk: 'centre', decor: 'workshop' }],
  ['secretariat', { wall: '#efe3d0', windowX: 450, desk: 'left', decor: 'archive' }],
  ['open-office', { wall: '#cfe0d6', windowX: 268, desk: 'bothSides', decor: 'whiteboard' }],
  ['manager-office', { wall: '#d5d6e6', windowX: 470, desk: 'left', decor: 'bookcase' }],
  ['server-room', { ...defaultLook, wall: '#d3dbe2' }],
])

export const lookOf = (roomId: string): RoomLook => looks.get(roomId) ?? defaultLook
