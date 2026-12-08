import { LEVEL, LIMP, mixArm, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { GLAD, STUDYING } from "./faces.ts";
import { smooth } from "./flight.ts";
import { dropped, placed, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// She takes this long over it: her hand out before her by the first time, drawn in close between
/// the next two, and down between the last.
export const NAILS = 5.4;
const UP = [0.15, 0.95] as const;
const IN = [2.3, 2.95] as const;
const DOWN = [4.4, 5.2] as const;
/// Her hand held out before her, its back to her and her fingers fanned, and then drawn in near
/// her face, turned over, her fingers curled in toward her palm so their nails are in a row. Both
/// keep her fingertips a little under the height of her eyes, so she looks down at them.
const OUT: Arm = { ...LIMP, raise: 0.08, swing: 0.9, bend: 0.9, twist: -0.25, flex: -0.45, roll: -1.3, splay: 0.3 };
const NEAR: Arm = { ...LIMP, raise: 0.12, swing: 0.7, bend: 1.2, twist: -0.2, grip: 0.7, flex: 0.25, roll: 1.3 };
/// Where her hand is from her eyes in each, down and to its side in radians, which her head and
/// her eyes share between them, her eyes there first.
const SEEN = { out: { nod: 0.25, turn: 0.34 }, near: { nod: 0.4, turn: 0.36 } } as const;
const HEADS = 0.5;

/// She looks her nails over on the hand toward the middle of the screen, to her right on it (1)
/// or her left (-1): held out with her fingers spread, then close with them curled, and is done.
export function checking(w: number, toward: number): Stance {
  const up = placed(UP[0], UP[1], w) * (1 - dropped(DOWN[0], DOWN[1] - 0.1, w));
  const folded = placed(UP[0] - 0.05, UP[1] - 0.15, w) * (1 - dropped(DOWN[0] + 0.15, DOWN[1], w));
  const near = placed(IN[0], IN[1], w);
  const held = mixArm(OUT, NEAR, near);
  const tilting = there(1.2, 1.5, 2.1, w) - 0.7 * there(3.3, 3.55, 4.1, w);
  const hand: Arm = {
    ...LIMP,
    raise: held.raise * up,
    swing: held.swing * up,
    bend: held.bend * folded,
    twist: held.twist * up,
    roll: held.roll * smooth(UP[0], UP[1] - 0.2, w) * (1 - smooth(DOWN[0], DOWN[1] - 0.2, w)),
    splay: held.splay * smooth(UP[1] - 0.35, UP[1] + 0.1, w),
    grip: held.grip * up,
    flex: held.flex * up,
    wag: 0.18 * tilting * up,
  };
  const looking = placed(0.05, 0.5, w) * (1 - smooth(DOWN[0] - 0.1, DOWN[0] + 0.3, w));
  const following = placed(0.3, 1.0, w) * (1 - smooth(DOWN[0], DOWN[0] + 0.5, w));
  const seen = { nod: SEEN.out.nod + (SEEN.near.nod - SEEN.out.nod) * near, turn: SEEN.out.turn + (SEEN.near.turn - SEEN.out.turn) * near };
  const body: Body = {
    ...STILL,
    bow: -0.03 * looking * (1 - near) + 0.04 * near * looking,
    head: { ...LEVEL, nod: HEADS * seen.nod * following, turn: toward * HEADS * seen.turn * following, tilt: toward * (0.1 - 0.22 * near) * following },
    eyes: { nod: (1 - HEADS) * seen.nod * looking, turn: toward * (1 - HEADS) * seen.turn * looking },
    ...sided(toward, hand, LIMP),
  };
  const face = mixFace(mixFace(PLAIN, STUDYING, looking), GLAD, there(DOWN[0] - 0.2, DOWN[0] + 0.2, NAILS, w));
  return { tilt: 0, turn: 0, body, face };
}
