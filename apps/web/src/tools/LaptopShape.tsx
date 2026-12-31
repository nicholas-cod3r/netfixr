/**
 * `jack` is the middle of its network port, which is in the front edge and smaller than others. `button` is
 * that of its power button, in the corner of the palm rest.
 */
export const LAPTOP_SIZE = {
  width: 172,
  height: 164,
  glass: { x: 14, y: 6, width: 144, height: 84 },
  jack: { x: 28, y: 157.6, scale: 0.42 },
  button: { x: 157, y: 143 },
} as const

const { x, y, width, height } = LAPTOP_SIZE.glass
const HOLE = `M ${x} ${y} v ${height} h ${width} v ${-height} Z`

/** Its shadow on the wall, which does not fall on what is seen through the glass. */
export const LaptopShadow = () => (
  <path
    className="plate-shadow"
    fillRule="evenodd"
    d={`M 11 4 H 167 V 104 L 175 156 V 168 H 3 V 156 L 11 104 Z ${HOLE}`}
  />
)

/** With its picture the glass is only a hole: what it shows lies behind the drawing. */
export const LaptopLid = ({ lit }: { readonly lit: boolean }) => (
  <>
    <path
      className="laptop-lid"
      d={`M 14 0 H 158 Q 164 0 164 6 V 97 H 8 V 6 Q 8 0 14 0 Z ${HOLE}`}
    />
    <rect className={lit ? 'glass' : 'glass dark'} {...LAPTOP_SIZE.glass} />
  </>
)

/** Everything on the lower half gets wider towards the player, like its sides. `across` is from the middle. */
const onDeck = (across: number, y: number): string => {
  const sideAt = 78 + ((y - 100) * 8) / 53
  return `${(86 + (across * sideAt) / 78).toFixed(1)} ${y}`
}

/** An outline on the lower half, given by its corners. */
const outline = (...corners: readonly (readonly [across: number, y: number])[]): string =>
  `M ${corners.map(([across, y]) => onDeck(across, y)).join(' L ')} Z`

const box = (left: number, right: number, top: number, bottom: number): string =>
  outline([left, top], [right, top], [right, bottom], [left, bottom])

/** The key rows: top and bottom, and the widths of the keys. The nearer ones are higher. */
const rows: readonly (readonly [top: number, bottom: number, widths: readonly number[]])[] = [
  [103.7, 108.2, [...Array<number>(13).fill(1), 2]],
  [109.2, 113.9, [1.25, ...Array<number>(12).fill(1)]],
  [114.9, 119.8, [1.75, ...Array<number>(12).fill(1)]],
  [120.8, 125.9, [1.25, ...Array<number>(11).fill(1), 2.75]],
  [126.9, 132.3, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]],
]

const ROW_WIDTH = 15
/** From the left end of a row to its place across the lower half. */
const across = (position: number): number => (position / ROW_WIDTH - 0.5) * 142
const GAP = 0.6

const KEYS = rows
  .flatMap(([top, bottom, widths]) => {
    let end = 0
    return widths.map((width) => {
      const start = end
      end += width
      return box(across(start) + GAP, across(end) - GAP, top, bottom)
    })
  })
  .join(' ')

/** Like an L upside down: it is wider in the second row than in the third one. */
const ENTER = outline(
  [across(13.25) + GAP, 109.2],
  [across(ROW_WIDTH) - GAP, 109.2],
  [across(ROW_WIDTH) - GAP, 119.8],
  [across(13.75) + GAP, 119.8],
  [across(13.75) + GAP, 113.9],
  [across(13.25) + GAP, 113.9],
)

/**
 * The lower half, seen from above and in front, so that it gets wider towards the player. Without its port
 * and its button.
 */
export const LaptopBase = ({ name }: { readonly name: string }) => (
  <>
    <rect className="laptop-hinge" x={22} y={95} width={128} height={7} />
    <path className="laptop-front" d="M 0 152 H 172 V 160 Q 172 164 168 164 H 4 Q 0 164 0 160 Z" />
    <path className="laptop-base" d="M 8 100 H 164 L 172 153 H 0 Z" />
    <path className="laptop-keyboard" d={box(-72.5, 72.5, 102.5, 133.5)} />
    <path className="laptop-keys" d={KEYS} />
    <path className="laptop-keys" d={ENTER} />
    <path className="laptop-touchpad" d={box(-16, 16, 137, 149)} />
    <text className="laptop-name" x={9} y={147}>
      {name}
    </text>
  </>
)
