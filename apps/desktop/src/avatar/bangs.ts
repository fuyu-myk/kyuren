import { LEVEL, LIMP, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { BEAMING, PLEASED, TENDING } from "./faces.ts";
import { smooth } from "./flight.ts";
import { dropped, placed, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// She takes this long over it. Her eyes are on her fringe before her hand, her two strokes are
/// unlike with a pause between, and her hand comes down as she nods, so no two beats match.
export const BANGS = 3.2;
const LOOKS = [0.05, 0.3] as const;
const REACHES = [0.1, 0.6] as const;
const FIRST = [0.73, 0.9, 1.12] as const;
const SECOND = [1.3, 1.6, 1.88] as const;
const FLUFF = [1.93, 2.01, 2.15] as const;
const DOWN = [2.04, 2.88] as const;
const NOD = [2.25, 2.5, 2.85] as const;
/// Her fingertips at her fringe over the outer end of her brow, her hand beside her face so it
/// hides neither eye, her fingers part curled and her wrist bent to lay them on it.
const FRINGE: Arm = { ...LIMP, raise: 0.2, swing: 1.2, bend: 1.4, twist: -0.08, grip: 0.35, flex: 0.15 };
/// A stroke is her wrist bent back and her fingers curling, her arm hardly in it, in radians and
/// parts of a fist; the first stroke is this much of the second.
const DRAWS = 0.65;
const CURLS = 0.45;
const ROCKS = 0.15;
const ARM = 0.08;
const SHORT = 0.65;
/// On its way up and down her forearm is turned out this far, in radians, so her hand passes
/// beside her face and not across it.
const ROUND = 0.5;
/// Her eyes go up and to her hand this far, her head down and tipped to it, and her nod, in radians.
const UP = 0.15;
const ASIDE = 0.1;
const LOWERED = 0.06;
const TIPS = 0.12;
const NODS = 0.18;

/// She puts her fringe in place with the fingertips of the hand toward the middle of the screen,
/// to her right on it (1) or her left (-1), her eyes up on it, and nods once it is done, or by so
/// much of a nod.
export function tidying(w: number, toward: number, nods = 1): Stance {
  const up = placed(REACHES[0], REACHES[1], w) * (1 - dropped(DOWN[0], DOWN[1] - 0.08, w));
  const folded = placed(REACHES[0] - 0.03, REACHES[1] - 0.1, w) * (1 - dropped(DOWN[0] + 0.15, DOWN[1], w));
  const stroke = SHORT * there(...FIRST, w) + there(...SECOND, w);
  const fluff = there(...FLUFF, w);
  const hand: Arm = {
    ...LIMP,
    raise: FRINGE.raise * up,
    swing: FRINGE.swing * up,
    bend: FRINGE.bend * folded,
    twist: (FRINGE.twist + ARM * stroke) * up + ROUND * 4 * up * (1 - up),
    grip: (FRINGE.grip + CURLS * stroke - FRINGE.grip * fluff) * up,
    flex: (FRINGE.flex - DRAWS * stroke - 0.2 * fluff) * up,
    wag: ROCKS * stroke * up,
  };
  const looking = placed(LOOKS[0], LOOKS[1], w) * (1 - smooth(FLUFF[1], NOD[0] + 0.04, w));
  const tending = placed(0.12, REACHES[1] + 0.06, w) * (1 - smooth(FLUFF[1], NOD[1], w));
  const nod = nods * there(...NOD, w);
  const body: Body = {
    ...STILL,
    head: { ...LEVEL, nod: LOWERED * tending + NODS * nod, tilt: toward * (TIPS * tending - 0.06 * nod) },
    eyes: { nod: -UP * looking, turn: toward * ASIDE * looking },
    ...sided(toward, hand, LIMP),
  };
  const intent = mixFace(BEAMING, TENDING, smooth(0, LOOKS[1] + 0.1, w));
  const face = mixFace(mixFace(intent, PLEASED, smooth(FLUFF[1], NOD[0] + 0.06, w)), PLAIN, smooth(NOD[2] + 0.04, BANGS, w));
  return { tilt: 0, turn: 0, body, face };
}
