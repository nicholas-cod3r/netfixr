/**
 * Parts for mains power, drawn around their own centre. In Schuko parts the pins are 19 mm apart in
 * a well of 39 mm, as in the real ones; C13 and C14 are the pair used by computers and UPSs.
 */

interface PlugProps {
  readonly pluggedIn: boolean
}

export const SchukoOutlet = () => (
  <>
    <rect className="outlet-frame" x={-27} y={-27} width={54} height={54} rx={5} />
    <circle className="outlet-rim" r={23} />
    <circle className="outlet-well" r={20.5} />
    <circle className="outlet-floor" r={17.5} />
    {/* The guides at the sides keep the plug from turning. The protective earth is a narrow tongue
        at the top and one at the bottom, bent inwards from the rim. */}
    <path className="outlet-guide" d="M -21 -5 h 4.5 v 10 h -4.5 Z M 21 -5 h -4.5 v 10 h 4.5 Z" />
    <path
      className="outlet-earth"
      d="M -1.7 -20.5 h 3.4 v 3.6 l -0.7 1.4 h -2 l -0.7 -1.4 Z M -1.7 20.5 h 3.4 v -3.6 l -0.7 -1.4 h -2 l -0.7 1.4 Z"
    />
    <circle className="outlet-hole" cx={-9.7} r={2.9} />
    <circle className="outlet-hole" cx={9.7} r={2.9} />
    <circle className="outlet-screw" r={2.6} />
    <path className="outlet-slot" d="M -1.8 0 H 1.8" />
  </>
)

/** A C13 plug or outlet from the front: a wide box with its upper corners cut off. */
const c13Outline = 'M -19 -5 L -10 -14 H 10 L 19 -5 V 13 H -19 Z'

export const C13Outlet = () => (
  <>
    <rect className="inlet-frame" x={-23} y={-18} width={46} height={35} rx={3} />
    <path className="inlet-opening" d={c13Outline} />
    <path className="c13-face" d="M -15 -3.5 L -8 -10 H 8 L 15 -3.5 V 9 H -15 Z" />
    <path className="c13-slots" d="M -8 0 V 5.5 M 0 -6.5 V -1 M 8 0 V 5.5" />
  </>
)

/** Where the cord comes out of a device that it is part of. */
export const Gland = () => (
  <>
    <circle className="gland" r={9} />
    <path className="gland-boot" d="M -6.5 -4 Q 0 -9 6.5 -4 L 5.5 17 H -5.5 Z" />
    <path className="power-plug-ribs" d="M -4.5 3 H 4.5 M -4 7 H 4 M -4 11 H 4" />
  </>
)

export const C14Inlet = () => (
  <>
    <rect className="inlet-frame" x={-23} y={-18} width={46} height={35} rx={3} />
    <path className="inlet-opening" d={c13Outline} />
    <path className="inlet-pins" d="M -8 0 V 6 M 0 -7.5 V -1.5 M 8 0 V 6" />
  </>
)

export const SchukoPlug = ({ pluggedIn }: PlugProps) =>
  pluggedIn ? (
    // Seen from behind: it covers the whole well, with the cable leaving downwards.
    <>
      <path
        className="power-plug-body"
        d="M -20.5 -5 A 21 21 0 0 1 20.5 -5 H 17.5 V 5 H 20.5 A 21 21 0 0 1 -20.5 5 H -17.5 V -5 Z"
      />
      <circle className="power-plug-grip" r={13.5} />
      <path className="power-plug-body" d="M -8 -5 Q 0 -11 8 -5 L 6 20 H -6 Z" />
      <path className="power-plug-ribs" d="M -6 7 H 6 M -5.5 11 H 5.5 M -5 15 H 5" />
    </>
  ) : (
    // Seen from the side, with the two round pins at the tip and the earth contact in its groove.
    <>
      <path className="power-plug-pins" d="M -9.7 -25 V -9 M 9.7 -25 V -9" />
      <path
        className="power-plug-body"
        d="M -20 -10 H 20 V -1 Q 20 9 8 13 L 6 24 H -6 L -8 13 Q -20 9 -20 -1 Z"
      />
      <path className="power-plug-groove" d="M -3 -10 H 3 V 0 H -3 Z" />
      <path className="power-plug-earth" d="M 0 -9.5 V -1.5" />
      <path className="power-plug-ribs" d="M -11 5 H 11 M -9 9 H 9 M -7 17 H 7" />
    </>
  )

/** Seen from behind: the thick body stays outside, with the cable leaving downwards. */
const PluggedInlet = () => (
  <>
    <path className="power-plug-body" d="M -21 -6 L -11 -16 H 11 L 21 -6 V 15 H -21 Z" />
    <path className="power-plug-grip" d="M -16 -4 L -8.5 -11.5 H 8.5 L 16 -4 V 10.5 H -16 Z" />
    <path className="power-plug-body" d="M -9 -4 Q 0 -10 9 -4 L 6 21 H -6 Z" />
    <path className="power-plug-ribs" d="M -7.5 5 H 7.5 M -7 9 H 7 M -6 13 H 6 M -5.5 17 H 5.5" />
  </>
)

/** The plug at the end of a power strip's cord. */
export const C14Plug = ({ pluggedIn }: PlugProps) =>
  pluggedIn ? (
    <PluggedInlet />
  ) : (
    <>
      <path className="power-plug-pins thin" d="M -8 -25 V -15 M 0 -25 V -15 M 8 -25 V -15" />
      <path
        className="power-plug-body"
        d="M -21 -17 H 21 V 2 L 9 11 L 6 24 H -6 L -9 11 L -21 2 Z"
      />
      <path className="power-plug-ribs" d="M -21 -12 H 21 M -8 14 H 8 M -7 18 H 7" />
    </>
  )

/** The plug that goes into a device. */
export const C13Plug = ({ pluggedIn }: PlugProps) =>
  pluggedIn ? (
    <PluggedInlet />
  ) : (
    <>
      <path
        className="power-plug-body"
        d="M -19 -22 H 19 V 1 L 9 10 L 6 24 H -6 L -9 10 L -19 1 Z"
      />
      <path
        className="power-plug-ribs"
        d="M -10 -22 V -7 M 10 -22 V -7 M -6 -2 H 6 M -6 2 H 6 M -8 13 H 8 M -7 17 H 7"
      />
    </>
  )
