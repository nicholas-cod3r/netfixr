import { memo, type ReactNode } from 'react'
import { BEYOND, FLOOR_Y, SCENE } from './layout.ts'

/** Where the wooden panels on the lower part of the wall begin. */
const PANELS_Y = 256

const WallPanels = () => (
  <g className="wall-panels">
    <defs>
      <pattern
        id="wall-panel"
        x={-18}
        y={PANELS_Y}
        width={118}
        height={FLOOR_Y - PANELS_Y}
        patternUnits="userSpaceOnUse"
      >
        <rect className="panel-wood" width={118} height={FLOOR_Y - PANELS_Y} />
        <rect className="panel-inset" x={11} y={22} width={96} height={138} rx={1} />
        <path className="panel-shade" d="M 11 160 V 22 H 107" />
      </pattern>
    </defs>
    <rect
      fill="url(#wall-panel)"
      x={-BEYOND}
      y={PANELS_Y}
      width={SCENE.width + 2 * BEYOND}
      height={FLOOR_Y - PANELS_Y}
    />
    <rect
      className="panel-rail"
      x={-BEYOND}
      y={PANELS_Y - 4}
      width={SCENE.width + 2 * BEYOND}
      height={9}
    />
    <rect
      className="panel-rail"
      x={-BEYOND}
      y={FLOOR_Y - 12}
      width={SCENE.width + 2 * BEYOND}
      height={12}
    />
  </g>
)

/** On the floor below the desk, seen from above at a low angle. */
const Carpet = () => (
  <g className="carpet">
    <path className="carpet-edge" d="M 36 458 H 700 L 752 530 H -16 Z" />
    <path className="carpet-border" d="M 49 464 H 687 L 727 522 H 9 Z" />
    <path className="carpet-middle" d="M 66 470 H 670 L 698 514 H 38 Z" />
  </g>
)

const Curtain = ({ x }: { readonly x: number }) => (
  <g transform={`translate(${x} 42)`}>
    <path
      className="curtain"
      d="M 2 0 H 54 L 58 200 Q 50 206 43 200 Q 36 206 29 200 Q 22 206 14 200 Q 6 206 -2 200 Z"
    />
    <path className="curtain-fold" d="M 15 4 L 13 200 M 28 4 V 200 M 41 4 L 43 200" />
  </g>
)

/** On both sides of the window, which is at x = 470. */
const Curtains = () => (
  <g>
    <Curtain x={434} />
    <Curtain x={650} />
    <rect className="curtain-rod" x={424} y={37} width={292} height={7} rx={3.5} />
    <circle className="curtain-rod" cx={422} cy={40.5} r={7} />
    <circle className="curtain-rod" cx={718} cy={40.5} r={7} />
  </g>
)

interface PictureProps {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly children: ReactNode
}

/** A painting in a gilded frame. What is in it begins at the corner of the canvas. */
const Painting = ({ x, y, width, height, children }: PictureProps) => (
  <g transform={`translate(${x} ${y})`}>
    <rect className="gilded" x={-12} y={-12} width={width + 24} height={height + 24} rx={2} />
    <rect className="gilded dark" x={-5} y={-5} width={width + 10} height={height + 10} />
    {children}
  </g>
)

const MountainLake = () => (
  <Painting x={92} y={10} width={176} height={104}>
    <rect fill="#e9cfa6" width={176} height={104} />
    <circle fill="#f8ecd0" cx={126} cy={30} r={11} />
    <path fill="#8fa3b5" d="M 0 66 L 34 24 L 62 54 L 92 14 L 134 60 L 156 40 L 176 58 V 72 H 0 Z" />
    <path fill="#f4f1e6" d="M 92 14 L 79 31 L 88 28 L 94 35 L 101 28 L 107 31 Z" />
    <path fill="#4b6b57" d="M 0 62 Q 40 52 78 68 T 176 62 V 76 H 0 Z" />
    <rect fill="#5d87a1" y={74} width={176} height={30} />
    <path
      fill="none"
      stroke="#b9d0da"
      strokeWidth={2}
      d="M 20 84 H 58 M 96 81 H 150 M 62 93 H 112"
    />
  </Painting>
)

const SailingShip = () => (
  <Painting x={-352} y={70} width={150} height={100}>
    <rect fill="#c8d8dc" width={150} height={100} />
    <path fill="#eef0ea" d="M 8 30 Q 20 16 34 26 Q 48 18 56 32 H 8 Z" />
    <rect fill="#3d6579" y={70} width={150} height={30} />
    <path fill="#5b3a29" d="M 52 62 H 112 L 100 78 H 62 Z M 80 12 H 83 V 62 H 80 Z" />
    <path fill="#f6f0df" d="M 78 16 V 56 H 54 Q 72 40 78 16 Z M 86 20 Q 108 36 108 56 H 86 Z" />
    <path fill="none" stroke="#8fb0bf" strokeWidth={2} d="M 12 84 H 46 M 90 88 H 138" />
  </Painting>
)

/** Whoever founded the company. */
const Portrait = () => (
  <Painting x={1216} y={60} width={88} height={112}>
    <rect fill="#5a5346" width={88} height={112} />
    <path fill="#2b333d" d="M 6 112 Q 8 78 34 74 H 54 Q 80 78 82 112 Z" />
    <path fill="#f4f1e6" d="M 34 74 H 54 L 44 98 Z" />
    <path fill="#7d2f3a" d="M 41 78 H 47 L 50 98 L 44 106 L 38 98 Z" />
    <rect fill="#d9a884" x={37} y={60} width={14} height={18} />
    <ellipse fill="#e3b591" cx={44} cy={46} rx={17} ry={21} />
    <path fill="#c9c6bf" d="M 26 46 Q 22 20 44 20 Q 66 20 62 46 Q 58 30 44 32 Q 30 30 26 46 Z" />
  </Painting>
)

const Certificate = ({ y }: { readonly y: number }) => (
  <g transform={`translate(726 ${y})`}>
    <rect className="curtain-rod" width={66} height={52} rx={1} />
    <rect className="certificate" x={5} y={5} width={56} height={42} />
    <path className="certificate-title" d="M 18 14 H 48" />
    <path className="certificate-text" d="M 13 22 H 53 M 13 27 H 53 M 13 32 H 38" />
    <path className="certificate-ribbon" d="M 45 37 L 42 46 L 47 43 L 52 46 L 49 37 Z" />
    <circle className="brass" cx={47} cy={36} r={5} />
  </g>
)

/** What closes the desk at the back, so that it is not a mere table. The computer stands in front of it. */
const DeskBack = () => (
  <g>
    <rect className="desk-back" x={80} y={320} width={280} height={152} />
    <rect className="desk-inset" x={100} y={396} width={120} height={62} rx={1} />
  </g>
)

/** A banker's lamp on the desk, whose top is at y = 310. */
const DeskLamp = () => (
  <g transform="translate(353 310)">
    <path
      className="brass"
      d="M -16 0 Q -16 -6 -6 -7 H 6 Q 16 -6 16 0 Z M -2 -46 H 2 V -6 H -2 Z"
    />
    <path className="lamp-glass" d="M -27 -44 Q -26 -62 -10 -62 H 10 Q 26 -62 27 -44 Z" />
    <path className="lamp-shine" d="M -19 -50 Q -17 -57 -9 -57 H 2" />
    <path className="brass" d="M -3 -66 H 3 V -61 H -3 Z" />
  </g>
)

/** The leather chair of the manager, with its high back. */
const Chair = () => (
  <g className="chair" transform="translate(727 222)">
    <path
      className="chair-base"
      d="M -5 190 H 5 V 232 H -5 Z M 0 226 L 52 244 V 249 L 0 238 L -52 249 V 244 Z M -4 232 H 4 V 250 H -4 Z"
    />
    <circle className="chair-wheel" cx={-50} cy={250} r={6} />
    <circle className="chair-wheel" cx={50} cy={250} r={6} />
    <circle className="chair-wheel" cx={0} cy={252} r={6} />
    <path
      className="leather"
      d="M -34 0 Q 0 -10 34 0 Q 44 4 44 18 L 40 158 H -40 L -44 18 Q -44 4 -34 0 Z"
    />
    <path className="seam" d="M -41 48 Q 0 56 41 48 M -41 98 Q 0 106 41 98" />
    {[24, 75, 128].map((y) =>
      [-20, 0, 20].map((x) => (
        <circle key={`${x},${y}`} className="leather-button" cx={x} cy={y} r={2.2} />
      )),
    )}
    <path
      className="leather light"
      d="M -46 156 Q 0 146 46 156 Q 54 160 52 176 Q 50 190 40 190 H -40 Q -50 190 -52 176 Q -54 160 -46 156 Z"
    />
    {[-1, 1].map((side) => (
      <g key={side} transform={`scale(${side} 1)`}>
        <path className="chair-base" d="M 52 122 H 59 V 172 H 50 V 165 H 52 Z" />
        <rect className="leather light" x={45} y={112} width={19} height={13} rx={6} />
      </g>
    ))}
  </g>
)

/** A colour, a width and a height. */
type Book = readonly [fill: string, width: number, height: number]

const volumes = (fill: string, width: number, height: number, count: number): readonly Book[] =>
  Array.from({ length: count }, () => [fill, width, height])

const shelves: readonly (readonly Book[])[] = [
  [
    ['#7a3b32', 16, 58],
    ['#33506b', 20, 66],
    ['#c79a4b', 13, 52],
    ['#4b6b57', 18, 62],
    ['#8a5a7a', 14, 56],
    ['#5b6875', 17, 60],
  ],
  volumes('#33506b', 16, 60, 4),
  volumes('#7a3b32', 15, 62, 7),
]

const Bookcase = () => (
  <g transform="translate(804 172)">
    <path
      className="trophy"
      d="M 20 -34 H 48 V -24 Q 48 -10 37 -9 V -5 H 46 V 0 H 22 V -5 H 31 V -9 Q 20 -10 20 -24 Z"
    />
    <g className="globe" transform="translate(100 -33)">
      <path className="brass" d="M -13 33 Q -11 27 -2 27 V 20 H 2 V 27 Q 11 27 13 33 Z" />
      <circle className="globe-sea" r={20} />
      <path
        className="globe-land"
        d="M -12 -14 Q -2 -19 3 -13 L -1 -6 L -7 -4 L -5 3 L -10 8 Q -18 1 -12 -14 Z M 6 -6 Q 14 -10 18 -4 Q 19 6 11 13 L 7 5 Z"
      />
      <path className="globe-arc" d="M 8 -22 A 23.5 23.5 0 1 1 -8 22" />
    </g>
    <rect className="case-frame" width={140} height={300} rx={3} />
    {shelves.map((books, shelf) => {
      const bottom = 92 + shelf * 84
      return (
        <g key={shelf}>
          <rect className="case-back" x={9} y={bottom - 76} width={122} height={76} />
          {books.map(([fill, width, height], index) => {
            const x = 13 + books.slice(0, index).reduce((sum, [, before]) => sum + before + 1, 0)
            return (
              <g key={index} transform={`translate(${x} ${bottom - height})`}>
                <rect fill={fill} width={width} height={height} rx={1} />
                <path className="book-band" d={`M 0 9 H ${width} M 0 ${height - 9} H ${width}`} />
              </g>
            )
          })}
        </g>
      )
    })}
    <g transform="translate(86 130)">
      <rect className="brass" width={38} height={46} rx={1} />
      <rect className="photo" x={4} y={4} width={30} height={38} />
      <path
        className="photo-person"
        d="M 6 42 Q 6 27 14 27 Q 20 27 21 33 Q 23 28 27 28 Q 33 28 33 42 Z"
      />
      <circle className="photo-face" cx={14} cy={20} r={5.5} />
      <circle className="photo-face" cx={26} cy={23.5} r={4.5} />
    </g>
    <rect className="case-back" x={9} y={268} width={122} height={24} />
  </g>
)

/** It stands on the floor, as high as the rest of the furniture goes down. */
const Plant = ({ x }: { readonly x: number }) => (
  <g transform={`translate(${x} 314) scale(1.65)`}>
    <path
      className="leaf"
      d="M 0 40 Q -52 10 -44 -46 Q -8 -22 0 40 Q -14 -34 6 -74 Q 26 -30 0 40 Q 10 -22 52 -40 Q 50 14 0 40 Z"
    />
    <path className="pot" d="M -30 38 H 30 L 22 98 H -22 Z" />
  </g>
)

/** For visitors. */
const Sofa = () => (
  <g transform="translate(-458 318)">
    <path
      className="chair-base"
      d="M 18 146 H 34 L 30 158 H 22 Z M 326 146 H 342 L 338 158 H 330 Z"
    />
    <path className="leather" d="M 20 10 Q 20 0 32 0 H 328 Q 340 0 340 10 V 100 H 20 Z" />
    {[30, 62].map((y, row) =>
      Array.from({ length: 9 - row }, (_, index) => (
        <circle
          key={`${row},${index}`}
          className="leather-button"
          cx={52 + row * 16 + index * 32}
          cy={y}
          r={2.6}
        />
      )),
    )}
    {[38, 133, 228].map((x) => (
      <rect key={x} className="leather light" x={x} y={82} width={94} height={34} rx={9} />
    ))}
    <rect className="leather" x={24} y={114} width={312} height={34} rx={4} />
    {[0, 314].map((x) => (
      <path
        key={x}
        className="leather light"
        transform={`translate(${x} 0)`}
        d="M 4 148 V 62 Q -4 30 23 30 Q 50 30 42 62 V 148 Z"
      />
    ))}
  </g>
)

const FloorLamp = () => (
  <g transform="translate(-64 130)">
    <path
      className="brass"
      d="M -2.5 50 H 2.5 V 338 H -2.5 Z M -24 346 Q -22 337 0 337 Q 22 337 24 346 Z"
    />
    <path className="lamp-shade" d="M -20 0 H 20 L 36 56 H -36 Z" />
  </g>
)

/** A low cupboard with a decanter and two glasses. */
const Sideboard = () => (
  <g transform="translate(1150 352)">
    <path className="sideboard-leg" d="M 12 110 H 24 V 124 H 12 Z M 196 110 H 208 V 124 H 196 Z" />
    <rect className="case-frame" width={220} height={112} rx={2} />
    {[10, 113].map((x) => (
      <g key={x}>
        <rect className="sideboard-door" x={x} y={14} width={97} height={88} rx={1} />
        <circle className="brass" cx={x === 10 ? 98 : 122} cy={58} r={3.5} />
      </g>
    ))}
    <path className="decanter" d="M 60 0 Q 54 -28 70 -34 V -44 H 80 V -34 Q 96 -28 90 0 Z" />
    <path className="whisky" d="M 60 -1 Q 57 -14 60 -19 H 90 Q 93 -14 90 -1 Z" />
    <circle className="decanter" cx={75} cy={-50} r={6} />
    {[108, 130].map((x) => (
      <g key={x}>
        <path className="decanter" d={`M ${x} -20 h 17 l -2 20 h -13 Z`} />
        <path className="whisky" d={`M ${x + 1} -8 h 15 l -1 7 h -13 Z`} />
      </g>
    ))}
  </g>
)

/** What is at the left of x = 0 and at the right of x = 960 is seen in a wide window only. */
export const ManagerOffice = memo(() => (
  <g className="manager-office">
    <WallPanels />
    <Carpet />
    <Curtains />
    <MountainLake />
    <Certificate y={66} />
    <Certificate y={132} />
    <DeskBack />
    <DeskLamp />
    <Chair />
    <Bookcase />
    <Plant x={-545} />
    <SailingShip />
    <Sofa />
    <FloorLamp />
    <Plant x={1060} />
    <Portrait />
    <Sideboard />
  </g>
))
