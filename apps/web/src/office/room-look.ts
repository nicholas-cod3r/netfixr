/** What makes a room recognisable. Purely decorative: nothing here affects the game. */
export interface RoomLook {
  readonly wall: string
  readonly windowX: number
  /** Furniture is placed from the right-hand side instead of the left. */
  readonly mirrored: boolean
  readonly decor: 'cabinet' | 'whiteboard' | 'bookcase' | 'none'
}

const defaultLook: RoomLook = { wall: '#e3e9ee', windowX: 690, mirrored: false, decor: 'none' }

const looks: ReadonlyMap<string, RoomLook> = new Map([
  ['secretariat', { wall: '#efe3d0', windowX: 690, mirrored: false, decor: 'cabinet' }],
  ['open-office', { wall: '#cfe0d6', windowX: 50, mirrored: true, decor: 'whiteboard' }],
  ['manager-office', { wall: '#d5d6e6', windowX: 470, mirrored: false, decor: 'bookcase' }],
  ['server-room', { ...defaultLook, wall: '#d3dbe2' }],
])

export const lookOf = (roomId: string): RoomLook => looks.get(roomId) ?? defaultLook
