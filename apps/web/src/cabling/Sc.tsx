/**
 * SC parts for optical fibre, drawn around their own centre. They are green, as those with an angled end
 * face, which internet providers use.
 */

export const ScJack = () => (
  <>
    <rect className="sc-frame" x={-13} y={-14} width={26} height={27} rx={2} />
    <rect className="jack-opening" x={-8} y={-9} width={16} height={17} rx={1} />
    <circle className="sc-sleeve" r={3.5} />
  </>
)

interface PlugProps {
  readonly pluggedIn: boolean
}

export const ScPlug = ({ pluggedIn }: PlugProps) =>
  pluggedIn ? (
    <>
      <rect className="sc-body" x={-8} y={-9} width={16} height={17} rx={1} />
      <path className="sc-boot" d="M -4 -3 H 4 L 2.5 17 H -2.5 Z" />
    </>
  ) : (
    // The white ferrule at the tip holds the fibre.
    <>
      <rect className="sc-ferrule" x={-2} y={-20} width={4} height={7} />
      <rect className="sc-body" x={-8} y={-14} width={16} height={22} rx={1} />
      <path className="sc-boot" d="M -4 8 H 4 L 2.5 24 H -2.5 Z" />
    </>
  )
