import {
  FLOOR_Y,
  GLASS,
  RACK,
  RACK_FRAME,
  RACK_HOLES,
  RACK_UNIT,
  SCENE,
  type PlacedDevice,
} from './layout.ts'
import type { RoomLook } from './room-look.ts'

interface Props {
  readonly kind: 'rack' | 'office'
  readonly look: RoomLook
  /** The picture of their monitors lies behind the drawing and is seen through a hole. */
  readonly computers: readonly PlacedDevice[]
}

/** The room goes on beyond the scene, so that it fills a window of any shape. */
export const BEYOND = 4000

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
      <rect className="rack-frame" {...RACK_FRAME} rx={6} />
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

/** A filing cabinet. The printer stands on it. */
const Cabinet = () => (
  <g className="cabinet" transform="translate(735 300)">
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

/** Hangs on a hook. */
const CableCoil = ({ x, colour }: { readonly x: number; readonly colour: string }) => (
  <g className="coil" stroke={colour} transform={`translate(${x} 62)`}>
    <path className="hook" d="M 0 -12 V -4 Q 0 2 6 1" />
    <ellipse cx={0} cy={26} rx={17} ry={27} />
    <ellipse cx={2} cy={27} rx={13} ry={23} />
    <path d="M -6 50 Q -12 62 -4 70" />
  </g>
)

/** The colours of the wires, in pairs: the striped one comes first. */
const wireColours = {
  orange: '#e8842c',
  green: '#3f9a54',
  blue: '#3b74b5',
  brown: '#8a5a34',
} as const

type WireColour = keyof typeof wireColours

const wiringStandards: readonly (readonly [name: string, wires: readonly WireColour[]])[] = [
  ['T568A', ['green', 'green', 'orange', 'blue', 'blue', 'orange', 'brown', 'brown']],
  ['T568B', ['orange', 'orange', 'green', 'blue', 'blue', 'green', 'brown', 'brown']],
]

/** Which wire goes where in the plug of a network cable, as it hangs on the wall of many IT rooms. */
const WiringPoster = () => (
  <g className="poster" transform="translate(34 8)">
    <rect className="poster-paper" width={172} height={136} rx={2} />
    {wiringStandards.map(([name, wires], standard) => (
      <g key={name} transform={`translate(${14 + standard * 78} 0)`}>
        <text className="poster-title" x={33} y={21} textAnchor="middle">
          {name}
        </text>
        {wires.map((colour, wire) => {
          const x = 5 + wire * 8
          // The odd wires are the striped ones, whatever the standard.
          const isStriped = wire % 2 === 0
          return (
            <g key={wire}>
              <text className="poster-number" x={x} y={32} textAnchor="middle">
                {wire + 1}
              </text>
              <path className="poster-wire" stroke={wireColours[colour]} d={`M ${x} 46 V 122`} />
              {isStriped && <path className="poster-stripe" d={`M ${x} 46 V 122`} />}
              <rect className="poster-contact" x={x - 1.5} y={38} width={3} height={12} />
            </g>
          )
        })}
        <path className="poster-plug" d="M -1 36 H 67 V 92 H 57 V 102 H 9 V 92 H -1 Z" />
      </g>
    ))}
  </g>
)

/**
 * The room of the player: a poster above the shelves with the tools, for which see ToolShelf.tsx, spare parts,
 * and a bin with the ends of cables.
 */
const Workshop = () => (
  <g className="workshop">
    <WiringPoster />
    <g transform="translate(345 126)">
      <path className="bracket" d="M 30 8 V 24 L 48 8 M 190 8 V 24 L 172 8" />
      <rect className="shelf" width={220} height={8} rx={1} />
      <rect className="carton" x={10} y={-46} width={62} height={46} />
      <path className="carton-tape" d="M 41 -46 V -28" />
      <rect className="carton dark" x={78} y={-32} width={48} height={32} />
      <path className="carton-tape" d="M 102 -32 V -20" />
      {['#33506b', '#7a3b32', '#4b6b57', '#33506b'].map((fill, index) => (
        <g key={index} transform={`translate(${134 + index * 18} -56)`}>
          <rect fill={fill} width={16} height={56} rx={1} />
          <rect className="binder-label" x={4} y={9} width={8} height={18} />
        </g>
      ))}
    </g>
    <CableCoil x={606} colour="#3aa17e" />
    <CableCoil x={654} colour="#e0a526" />
    <g transform="translate(258 398)">
      <path className="scrap blue" d="M 12 8 Q 8 -20 20 -14 T 30 8" />
      <path className="scrap yellow" d="M 24 8 Q 30 -26 40 -12" />
      <path className="crumpled" d="M 26 6 L 24 -5 L 32 -11 L 42 -8 L 46 1 L 42 8 Z" />
      <path className="crumpled-fold" d="M 30 -7 L 34 0 L 42 -3 M 34 0 L 31 6" />
      <path className="bin" d="M 2 4 H 52 L 46 70 H 8 Z" />
      <path className="bin-ribs" d="M 15 12 L 18 64 M 27 12 V 64 M 39 12 L 36 64" />
      <rect className="bin-rim" y={1} width={54} height={6} rx={3} />
    </g>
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
    {look.decor === 'workshop' && <Workshop />}
  </g>
)
