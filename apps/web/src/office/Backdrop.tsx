import { memo } from 'react'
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

const Binder = ({ fill, x }: { readonly fill: string; readonly x: number }) => (
  <g transform={`translate(${x} -56)`}>
    <rect fill={fill} width={16} height={56} rx={1} />
    <rect className="binder-label" x={4} y={9} width={8} height={18} />
  </g>
)

/** The distance between two drawers of a filing cabinet, and where all of them stand. */
const DRAWER = 55
const CABINET_BOTTOM = 472

interface CabinetProps {
  readonly x: number
  readonly drawers: number
}

const Cabinet = ({ x, drawers }: CabinetProps) => {
  const height = drawers * DRAWER + 7
  return (
    <g className="cabinet" transform={`translate(${x} ${CABINET_BOTTOM - height})`}>
      <rect className="cabinet-body" width={150} height={height} rx={3} />
      {Array.from({ length: drawers }, (_, drawer) => (
        <g key={drawer} transform={`translate(8 ${8 + drawer * DRAWER})`}>
          <rect className="cabinet-drawer" width={134} height={47} rx={2} />
          <rect className="cabinet-label" x={47} y={7} width={40} height={13} rx={1} />
          <rect className="cabinet-handle" x={50} y={27} width={34} height={6} rx={3} />
        </g>
      ))}
    </g>
  )
}

/** A cardboard box for old files. */
const ArchiveBox = ({ x }: { readonly x: number }) => (
  <g transform={`translate(${x} -44)`}>
    <rect className="carton" width={58} height={44} />
    <rect className="carton dark" x={-1} width={60} height={11} />
    <rect className="binder-label" x={17} y={18} width={24} height={14} />
  </g>
)

/** What stands on a shelf from left to right: so many binders of a colour, a box, or nothing. */
type Files = readonly (readonly [what: string, count: number])[]

const fileWidths: Readonly<Record<string, number>> = { box: 64, gap: 10 }
const widthOf = (what: string): number => fileWidths[what] ?? 17

const FileRow = ({ files }: { readonly files: Files }) => {
  const items = files.flatMap(([what, count]) => Array.from({ length: count }, () => what))
  return items.map((what, index) => {
    const x = items.slice(0, index).reduce((sum, before) => sum + widthOf(before), 4)

    if (what === 'gap') {
      return null
    }

    return what === 'box' ? (
      <ArchiveBox key={index} x={x} />
    ) : (
      <Binder key={index} x={x} fill={what} />
    )
  })
}

const [blue, red, green, ochre, grey] = ['#33506b', '#7a3b32', '#4b6b57', '#c79a4b', '#5b6875']

const SHELF_Y = 124

/** Above the desk and above the printer. Those beyond the scene are seen in a wide window only. */
const fileShelves: readonly {
  readonly x: number
  readonly width: number
  readonly files: Files
}[] = [
  {
    x: 64,
    width: 336,
    files: [
      [red, 6],
      [grey, 5],
      ['gap', 2],
      [ochre, 3],
      ['box', 1],
    ],
  },
  {
    x: 700,
    width: 186,
    files: [
      ['box', 1],
      [blue, 4],
      [ochre, 2],
    ],
  },
  {
    x: -296,
    width: 336,
    files: [
      ['box', 1],
      [green, 7],
      ['gap', 2],
      [blue, 7],
    ],
  },
  {
    x: 910,
    width: 336,
    files: [
      [grey, 5],
      ['box', 2],
      [green, 5],
    ],
  },
]

/** Beside the desk and the printer. Most of them are seen in a wide window only. */
const tallCabinets = [-554, -400, -246, -92, 889, 1043, 1197, 1351]

/** Files everywhere: on shelves and in cabinets. The printer stands on the low one. */
const Archive = memo(() => (
  <g className="archive">
    {fileShelves.map(({ x, width, files }) => (
      <g key={x} transform={`translate(${x} ${SHELF_Y})`}>
        <path
          className="bracket"
          d={`M 30 8 V 22 L 46 8 M ${width - 30} 8 V 22 L ${width - 46} 8`}
        />
        <rect className="shelf" width={width} height={8} rx={1} />
        <FileRow files={files} />
      </g>
    ))}
    {tallCabinets.map((x) => (
      <Cabinet key={x} x={x} drawers={5} />
    ))}
    <Cabinet x={735} drawers={3} />
  </g>
))

/** A whiteboard with some notes, and a plant beside the desk. */
const Whiteboard = () => (
  <g>
    <g className="whiteboard" transform="translate(488 72) scale(0.78)">
      <rect className="board-frame" width={210} height={130} rx={3} />
      <rect className="board" x={6} y={6} width={198} height={118} />
      <path className="note blue" d="M 22 28 H 92 M 22 44 H 78 M 22 60 H 86" />
      <path className="note red" d="M 118 92 l 20 -26 l 18 14 l 26 -40" />
      <rect className="sticky" x={24} y={78} width={28} height={28} />
      <rect className="sticky pink" x={60} y={82} width={28} height={28} />
    </g>
    <g transform="translate(14 387) scale(0.85)">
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
        <Binder key={index} fill={fill} x={134 + index * 18} />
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
    {look.decor === 'archive' && <Archive />}
    {look.decor === 'whiteboard' && <Whiteboard />}
    {look.decor === 'bookcase' && <Bookcase />}
    {look.decor === 'workshop' && <Workshop />}
  </g>
)
