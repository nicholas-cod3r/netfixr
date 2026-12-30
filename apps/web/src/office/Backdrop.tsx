import { FLOOR_Y, GLASS, RACK, RACK_HOLES, RACK_UNIT, SCENE, type PlacedDevice } from './layout.ts'
import type { RoomLook } from './room-look.ts'

interface Props {
  readonly kind: 'rack' | 'office'
  readonly look: RoomLook
  /** The picture of their monitors lies behind the drawing and is seen through a hole. */
  readonly computers: readonly PlacedDevice[]
}

/** The room goes on beyond the scene, so that it fills a window of any shape. */
const BEYOND = 4000

const holes = Array.from({ length: RACK.units }, (_, unit) =>
  RACK_HOLES.map((offset) => RACK.top + (unit + offset) * RACK_UNIT),
).flat()

/** Polished metal, for the shielded sockets of active devices. */
const Chrome = () => (
  <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#ffffff" />
    <stop offset="0.35" stopColor="#c4ccd3" />
    <stop offset="0.5" stopColor="#8d99a3" />
    <stop offset="0.62" stopColor="#dfe5ea" />
    <stop offset="1" stopColor="#a3aeb7" />
  </linearGradient>
)

const Rack = () => {
  const bottom = RACK.top + RACK.units * RACK_UNIT
  return (
    <g className="rack">
      <rect
        className="rack-frame"
        x={RACK.left - 34}
        y={RACK.top - 12}
        width={RACK.right - RACK.left + 68}
        height={bottom - RACK.top + 24}
        rx={6}
      />
      <rect
        className="rack-inside"
        x={RACK.left - 12}
        y={RACK.top}
        width={RACK.right - RACK.left + 24}
        height={bottom - RACK.top}
      />
      {[RACK.left, RACK.right].map((x) => (
        <g key={x}>
          <rect className="rail" x={x - 12} y={RACK.top} width={24} height={bottom - RACK.top} />
          {holes.map((y) => (
            <rect key={y} className="rail-hole" x={x - 5} y={y - 5} width={10} height={10} rx={1} />
          ))}
        </g>
      ))}
      <rect className="rack-frame" x={RACK.left} y={bottom + 12} width={50} height={12} />
      <rect className="rack-frame" x={RACK.right - 50} y={bottom + 12} width={50} height={12} />
    </g>
  )
}

const Window = ({ x }: { readonly x: number }) => (
  <g className="window" transform={`translate(${x} 60)`}>
    <rect className="window-frame" width={200} height={150} rx={4} />
    <path className="sky" d="M 10 10 H 95 V 140 H 10 Z M 105 10 H 190 V 140 H 105 Z" />
    <path
      className="skyline"
      d="M 10 140 V 105 H 32 V 85 H 58 V 115 H 95 V 140 Z M 105 140 V 95 H 130 V 120 H 156 V 78 H 178 V 140 Z"
    />
    <rect className="window-frame" x={-10} y={148} width={220} height={9} rx={2} />
  </g>
)

/** A filing cabinet with binders on top. */
const Cabinet = () => (
  <g className="cabinet" transform="translate(735 300)">
    {['#b5483a', '#2f6f9f', '#2f6f9f', '#d29a2d', '#4c8a5b'].map((fill, index) => (
      <g key={index}>
        <rect fill={fill} x={14 + index * 19} y={-52} width={17} height={52} rx={1} />
        <rect className="paper" x={18 + index * 19} y={-42} width={9} height={18} />
      </g>
    ))}
    <rect className="cabinet-body" width={150} height={172} rx={3} />
    {[8, 63, 118].map((y) => (
      <g key={y}>
        <rect className="cabinet-drawer" x={8} y={y} width={134} height={47} rx={2} />
        <rect className="cabinet-handle" x={58} y={y + 14} width={34} height={6} rx={3} />
      </g>
    ))}
  </g>
)

/** A whiteboard with some notes, and a plant below the window. */
const Whiteboard = () => (
  <g>
    <g className="whiteboard" transform="translate(320 70)">
      <rect className="board-frame" width={210} height={130} rx={3} />
      <rect className="board" x={6} y={6} width={198} height={118} />
      <path className="note blue" d="M 22 28 H 92 M 22 44 H 78 M 22 60 H 86" />
      <path className="note red" d="M 118 92 l 20 -26 l 18 14 l 26 -40" />
      <rect className="sticky" x={24} y={78} width={28} height={28} />
      <rect className="sticky pink" x={60} y={82} width={28} height={28} />
    </g>
    <g transform="translate(150 372)">
      <path
        className="leaf"
        d="M 0 40 Q -52 10 -44 -46 Q -8 -22 0 40 Q -14 -34 6 -74 Q 26 -30 0 40 Q 10 -22 52 -40 Q 50 14 0 40 Z"
      />
      <path className="pot" d="M -30 38 H 30 L 22 98 H -22 Z" />
    </g>
  </g>
)

/** The books on each shelf: colour, width and height. */
const shelves = [
  [
    ['#7a3b32', 16, 58],
    ['#33506b', 20, 66],
    ['#c79a4b', 13, 52],
    ['#4b6b57', 18, 62],
    ['#8a5a7a', 14, 56],
  ],
  [
    ['#33506b', 18, 60],
    ['#33506b', 18, 60],
    ['#33506b', 18, 60],
    ['#c79a4b', 15, 50],
  ],
  [
    ['#4b6b57', 22, 64],
    ['#7a3b32', 15, 54],
    ['#5b6875', 19, 60],
    ['#c79a4b', 14, 48],
    ['#33506b', 17, 58],
  ],
] as const

/** A tall bookcase with a trophy on top. */
const Bookcase = () => (
  <g className="bookcase" transform="translate(745 172)">
    <path
      className="trophy"
      d="M 56 -34 H 84 V -24 Q 84 -10 73 -9 V -5 H 82 V 0 H 58 V -5 H 67 V -9 Q 56 -10 56 -24 Z"
    />
    <rect className="case-frame" width={140} height={300} rx={3} />
    {shelves.map((books, shelf) => {
      const bottom = 92 + shelf * 84
      return (
        <g key={shelf}>
          <rect className="case-back" x={9} y={bottom - 76} width={122} height={76} />
          {books.map(([fill, width, height], index) => {
            const x = 13 + books.slice(0, index).reduce((sum, [, before]) => sum + before + 1, 0)
            return (
              <rect
                key={index}
                fill={fill}
                x={x}
                y={bottom - height}
                width={width}
                height={height}
                rx={1}
              />
            )
          })}
        </g>
      )
    })}
    <rect className="case-back" x={9} y={268} width={122} height={24} />
  </g>
)

export const Backdrop = ({ kind, look, computers }: Props) => (
  <g className={`backdrop ${kind}`} clipPath="url(#around-glass)">
    <defs>
      <Chrome />
      <clipPath id="around-glass">
        <path
          clipRule="evenodd"
          d={[
            `M ${-BEYOND} ${-BEYOND} h ${3 * BEYOND} v ${3 * BEYOND} h ${-3 * BEYOND} Z`,
            ...computers.map(
              ({ x, y }) =>
                `M ${x + GLASS.x} ${y + GLASS.y} h ${GLASS.width} v ${GLASS.height} h ${-GLASS.width} Z`,
            ),
          ].join(' ')}
        />
      </clipPath>
    </defs>
    <rect
      fill={look.wall}
      x={-BEYOND}
      y={-BEYOND}
      width={SCENE.width + 2 * BEYOND}
      height={FLOOR_Y + BEYOND}
    />
    <rect
      className="floor"
      x={-BEYOND}
      y={FLOOR_Y}
      width={SCENE.width + 2 * BEYOND}
      height={BEYOND}
    />
    <rect
      className="skirting"
      x={-BEYOND}
      y={FLOOR_Y - 10}
      width={SCENE.width + 2 * BEYOND}
      height={10}
    />
    {kind === 'rack' ? <Rack /> : <Window x={look.windowX} />}
    {look.decor === 'cabinet' && <Cabinet />}
    {look.decor === 'whiteboard' && <Whiteboard />}
    {look.decor === 'bookcase' && <Bookcase />}
  </g>
)
