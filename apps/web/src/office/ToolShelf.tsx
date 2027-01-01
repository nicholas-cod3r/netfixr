import type { Messages } from '../i18n/messages.ts'
import { onActivate } from './activate.ts'

/** The upper edges of the boards. */
const boards = [160, 278, 370, 458]

/** Where things stand on the shelves, by their lower left corner. */
const [UPPER, MIDDLE, LOWER] = [278, 370, 458]

/** With its contacts down, as it is held when it is plugged in from above. */
const PlugTip = ({ x, y }: { readonly x: number; readonly y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect className="tip-body" x={-4} width={8} height={11} rx={1} />
    <path className="tip-contacts" d="M -2.4 7 V 11 M -0.8 7 V 11 M 0.8 7 V 11 M 2.4 7 V 11" />
  </g>
)

/** Small enough to be carried in one hand, and open, so that it can be seen what is in it. */
const Toolbox = () => (
  <>
    <path className="box-post" d="M 7 62 L 13 24 M 121 62 L 115 24" />
    <rect className="box-bar" x={9} y={20} width={110} height={7} rx={3} />
    <g className="screwdriver" transform="translate(15 0)">
      <path className="steel-rod" d="M 0 62 V 30" />
      <rect className="driver-handle" x={-5} y={4} width={10} height={27} rx={4} />
      <path className="driver-groove" d="M -1.7 9 V 27 M 1.7 9 V 27" />
    </g>
    {/* Presses the wires into a wall socket or a patch panel. */}
    <g className="punch-down" transform="translate(29 0)">
      <path className="steel" d="M -3 20 V 9 H -1 V 13 H 1 V 6 H 3 V 20 Z" />
      <path className="punch-body" d="M -3.5 18 H 3.5 L 5 28 V 62 H -5 V 28 Z" />
    </g>
    <g className="pliers" transform="translate(46 0)">
      <path className="grip" d="M -2 29 Q -9 40 -7 62 M 2 29 Q 9 40 7 62" />
      <path className="steel" d="M -4 31 L -8 22 Q -8 10 -2.5 3 H -0.6 V 31 Z" />
      <path className="steel" d="M 4 31 L 8 22 Q 8 10 2.5 3 H 0.6 V 31 Z" />
      <circle className="pivot" cy={25} r={2.6} />
    </g>
    {/* The hole in its head has the shape of the plug that it presses onto the cable. */}
    <g className="crimper" transform="translate(70 0)">
      <path className="grip" d="M -5 30 Q -11 42 -8 62 M 5 30 Q 11 42 8 62" />
      <path className="crimper-head" d="M -12 5 H 12 V 25 L 7 34 H -7 L -12 25 Z" />
      <path className="crimper-hole" d="M -6 11 H 6 V 20 H 3 V 24 H -3 V 20 H -6 Z" />
      <path className="tip-contacts" d="M -4 11 V 15 M -1.4 11 V 15 M 1.4 11 V 15 M 4 11 V 15" />
    </g>
    {/* The same lamps and socket as on the real one in the drawer. */}
    <g className="small-tester" transform="translate(84 12)">
      <rect className="tester-body" width={22} height={50} rx={3} />
      <rect className="tester-panel" x={3} y={4} width={16} height={17} rx={1.5} />
      {[0, 1, 2, 3].map((row) => (
        <g key={row}>
          <circle className="tester-light" cx={8} cy={7 + row * 3.7} r={1.3} />
          <circle className="tester-light" cx={14} cy={7 + row * 3.7} r={1.3} />
        </g>
      ))}
      <path className="tester-socket" d="M 5 26 H 17 V 36 H 14 V 39 H 8 V 36 H 5 Z" />
      <path
        className="tip-contacts"
        d="M 7.5 26 V 30 M 9.8 26 V 30 M 12.2 26 V 30 M 14.5 26 V 30"
      />
    </g>
    <g className="small-coil">
      <circle cx={114} cy={46} r={12} />
      <circle cx={114} cy={46} r={8} />
    </g>
    <path className="box-body" d="M 0 58 H 128 L 124 88 H 4 Z" />
    <path className="box-edge" d="M 0 58 H 128 L 127.3 63 H 0.7 Z" />
    {/* One end of the cable hangs out. */}
    <path className="small-coil" d="M 104 51 Q 100 58 100 69" />
    <PlugTip x={100} y={69} />
    {/* A clear pocket with plugs. */}
    <rect className="box-pocket" x={28} y={67} width={44} height={17} rx={2} />
    {[36, 50, 64].map((x) => (
      <PlugTip key={x} x={x} y={70} />
    ))}
  </>
)

/** Closed. The picture on it tells what is inside. */
const LaptopBag = () => (
  <>
    <path className="bag-handle" d="M 27 13 V 7 Q 27 3 31 3 H 47 Q 51 3 51 7 V 13" />
    <rect className="bag-body" y={11} width={78} height={51} rx={6} />
    <path className="bag-seam" d="M 5 19 H 73" />
    <rect className="bag-slider" x={60} y={16.5} width={8} height={5} rx={1.5} />
    <rect className="bag-screen" x={26} y={28} width={26} height={17} rx={2} />
    <path className="bag-keyboard" d="M 23 48 H 55 L 58 53 H 20 Z" />
  </>
)

interface Props {
  readonly t: Messages
  /** Whether the tools can be seen. */
  readonly open: boolean
  readonly onToggle: () => void
}

/**
 * The open shelves in the player's own room, with spare parts, the toolbox and the bag of the laptop. The
 * tools themselves are always in the drawer at the side of the page, which these two open
 * and close together.
 */
export const ToolShelf = ({ t, open, onToggle }: Props) => (
  <g className="tool-shelf">
    <rect className="shelf-back" x={8} y={160} width={224} height={304} />
    <g transform={`translate(150 ${MIDDLE})`}>
      <rect className="carton" y={-44} width={62} height={44} />
      <path className="carton-tape" d="M 31 -44 V -28" />
      <rect className="carton dark" x={8} y={-66} width={42} height={22} />
    </g>
    {/* A spare switch and a spare router. */}
    <g transform={`translate(36 ${MIDDLE})`}>
      <rect className="spare-device" y={-18} width={80} height={18} rx={2} />
      {[0, 1, 2, 3, 4].map((port) => (
        <rect key={port} className="spare-port" x={8 + port * 12} y={-12} width={9} height={7} />
      ))}
      <path className="antenna" d="M 12 -32 V -62 M 64 -32 V -62" />
      <rect className="spare-router" x={4} y={-34} width={68} height={16} rx={4} />
      <circle className="spare-light" cx={14} cy={-26} r={2} />
      <circle className="spare-light" cx={22} cy={-26} r={2} />
    </g>
    {/* A crate full of cables, and an old keyboard. */}
    <g transform={`translate(30 ${LOWER})`}>
      <path className="tangle blue" d="M 12 -40 Q 18 -68 36 -50 T 62 -46 Q 76 -66 88 -40" />
      <path className="tangle yellow" d="M 20 -40 Q 40 -74 54 -52 T 96 -40" />
      <path className="tangle grey" d="M 8 -40 Q 2 -60 20 -56 T 46 -40" />
      <rect className="crate" y={-44} width={104} height={44} rx={3} />
      <rect className="crate-hole" x={38} y={-34} width={28} height={8} rx={4} />
      <g transform="translate(134 -70) rotate(4)">
        <rect className="old-keyboard" width={28} height={70} rx={3} />
        <path className="old-keys" d="M 7 6 V 64 M 14 6 V 64 M 21 6 V 64" />
      </g>
    </g>
    {boards.map((y) => (
      <rect key={y} className="shelf" x={4} y={y} width={232} height={10} rx={1} />
    ))}
    <rect className="shelf-side" x={2} y={156} width={10} height={314} rx={1} />
    <rect className="shelf-side" x={228} y={156} width={10} height={314} rx={1} />
    <g
      className="tool-case"
      role="button"
      tabIndex={0}
      aria-label={t.toolbox}
      aria-expanded={open}
      transform={`translate(15 ${UPPER - 88})`}
      onClick={onToggle}
      onKeyDown={onActivate(onToggle)}
    >
      <title>{t.toolbox}</title>
      <rect className="case-grip" x={-2} y={-5} width={214} height={92} rx={6} />
      <Toolbox />
      <g transform="translate(132 26)">
        <LaptopBag />
      </g>
    </g>
  </g>
)
