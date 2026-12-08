import { LEVEL, LIMP, STILL, type Arm, type Body } from "./body.ts";
import { mixFace, type Face } from "./face.ts";
import { BEAMING, OOPS } from "./faces.ts";
import { smooth } from "./flight.ts";
import { there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// She takes this long to find her balance once down, still for the last of it, so what she does
/// next does not run on from the jump.
export const TOTTER = 0.85;
const STEADY = 0.62;
/// Her hips rock this often a second and this far, dying away, her arms out like wings for it.
const ROCKS = 1.9;
const FAR = 0.55;
const DIES = 3.4;
const WINGS: Arm = { ...LIMP, raise: 0.17, bend: 0.3, twist: 0.5, flex: -0.45 };

/// A little clumsy, she overbalances the way she was going (1 to her left), catches herself with
/// her arms out and a start, and beams again.
export function tottering(w: number, toward: number): Stance {
  const rock = Math.sin(2 * Math.PI * ROCKS * w) * Math.exp(-DIES * w) * smooth(0, 0.06, w) * (1 - smooth(0.4, STEADY, w));
  const out = there(0, 0.16, STEADY, w);
  const wing = (more: number): Arm => ({ ...LIMP, raise: WINGS.raise * out * more, bend: WINGS.bend * out, twist: WINGS.twist * out, flex: WINGS.flex * out });
  const body: Body = {
    ...STILL,
    shift: toward * FAR * rock,
    side: -toward * 0.14 * rock,
    toes: 0.3 * there(0, 0.1, 0.42, w),
    head: { ...LEVEL, tilt: -toward * 0.12 * rock },
    left: wing(toward > 0 ? 1.4 : 1),
    right: wing(toward > 0 ? 1 : 1.4),
  };
  const face: Face = mixFace(BEAMING, OOPS, there(0.02, 0.16, STEADY - 0.08, w));
  return { tilt: 0, turn: 0, body, face };
}
