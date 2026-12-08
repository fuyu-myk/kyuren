import { LEVEL, LIMP, mixArm, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { BEAMING, GLAD, SIGHING, SPENT } from "./faces.ts";
import { smooth } from "./flight.ts";
import { placed, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// She takes this long over it: her hand at her brow by the first time, then across it, swept off
/// its end, a long breath out with her whole body begun as her hand leaves it, and up again.
export const PHEW = 3.3;
const REACHES = 0.6;
const ACROSS = [0.7, 1.5] as const;
const FLICK = [1.42, 1.8] as const;
const DOWN = [1.76, 2.4] as const;
const SIGH = [1.46, 1.95, 2.6] as const;
const RISE = [2.45, 2.78, 3.2] as const;
/// Her elbow is up and out at her brow so her forearm lies above her eyes and not across them;
/// swept away, her hand is out and down at her side, where it would shake off what it wiped.
const BROW: Arm = { ...LIMP, raise: 0.2, swing: 2.8, bend: 1.2, twist: -1.7, grip: 0.2, shrug: 0.4 };
const TEMPLE: Arm = { ...LIMP, raise: 0.38, swing: 2.5, bend: 1.3, twist: -1.3, grip: 0.2, shrug: 0.55 };
const FLICKED: Arm = { ...LIMP, raise: 0.24, swing: 0.2, bend: 0.35, twist: 0.6, flex: -0.35 };
/// On the way there her arm goes out to her side by this much more of a raise, so her hand leaves
/// her brow sideways and does not come down in front of her face.
const OUT = 0.2;
/// Her wrist trails her arm, so the hand arrives last and drags as it is drawn, in radians.
const TRAILS = 0.45;
const DRAGS = 0.3;
const WHIPS = 0.45;
/// Drawn across, her hand rides up over her brow and her forearm rolls with it, her wrist bending
/// into the stroke, and her fingers fly open as she flicks it off, in radians.
const RIDES = 0.07;
const ROLLS = 0.5;
const PRESSES = 0.3;
const OPENS = 0.3;
/// Her head turns away under her hand as it is drawn across, and her weight goes the same way.
const TURNS = 0.32;
const SWAYS = 0.45;
/// Breathing out, she folds this far at the waist and the knees, and comes up past straight.
const SLUMPS = 0.22;
const DIPS = 0.16;

/// Her arm part of the way from one hold to another, her elbow folded or unfolded its own part of
/// the way, so her hand comes up and goes down close in front of her and is not thrust out.
function folded(from: Arm, to: Arm, k: number, elbow: number): Arm {
  return { ...mixArm(from, to, k), bend: from.bend + (to.bend - from.bend) * elbow };
}

/// She wipes her brow with the back of the hand toward the middle of the screen, to her right on
/// it (1) or her left (-1), her head turning away under it, sweeps it off, sags and springs up.
export function wiping(w: number, toward: number): Stance {
  const reach = placed(0.04, REACHES, w);
  const reached = folded(LIMP, BROW, reach, placed(0, 0.7 * REACHES, w));
  const draw = smooth(ACROSS[0], ACROSS[1], w);
  const drawn = mixArm(reached, TEMPLE, draw);
  const sweep = placed(FLICK[0], FLICK[1], w);
  const swept = folded(drawn, FLICKED, sweep, placed(FLICK[0], FLICK[1] - 0.1, w));
  const flicked = { ...swept, raise: swept.raise + OUT * 4 * sweep * (1 - sweep) };
  const fall = smooth(DOWN[0], DOWN[1] - 0.08, w);
  const lowered = folded(flicked, LIMP, fall, smooth(DOWN[0] + 0.1, DOWN[1], w));
  const whip = Math.sin(Math.PI * smooth(FLICK[0], FLICK[1] + 0.12, w));
  const swung = Math.sin(Math.PI * smooth(DOWN[1] - 0.25, DOWN[1] + 0.55, w));
  const hand: Arm = {
    ...lowered,
    raise: lowered.raise + RIDES * Math.sin(Math.PI * draw) * (1 - sweep),
    bend: lowered.bend - 0.12 * Math.sin(Math.PI * draw) * (1 - sweep),
    flex: lowered.flex + TRAILS * 4 * reach * (1 - reach) + PRESSES * Math.sin(Math.PI * draw) * (1 - sweep),
    wag: DRAGS * Math.sin(Math.PI * draw) * (1 - sweep) - WHIPS * whip * (1 - fall),
    roll: ROLLS * (2 * draw - 1) * reach * (1 - sweep),
    splay: OPENS * whip * (1 - fall),
    grip: lowered.grip * (1 - whip),
    swing: lowered.swing - 0.22 * swung,
  };
  const sigh = there(...SIGH, w);
  const rise = there(...RISE, w);
  const away = smooth(ACROSS[0] - 0.15, ACROSS[1] - 0.1, w) * (1 - smooth(FLICK[0] + 0.05, FLICK[1] + 0.2, w));
  const back = placed(0.1, REACHES, w) * (1 - smooth(ACROSS[0], ACROSS[1], w));
  const other: Arm = { ...LIMP, swing: 0.25 * sigh - 0.1 * rise, bend: 0.2 * sigh, raise: 0.06 * away };
  const body: Body = {
    ...STILL,
    bow: -0.05 * back + 0.07 * away + SLUMPS * sigh - 0.06 * rise,
    crouch: DIPS * sigh,
    toes: 0.3 * rise,
    twist: -toward * 0.12 * away,
    side: toward * 0.1 * whip,
    shift: -toward * SWAYS * away + toward * 0.3 * rise,
    head: { ...LEVEL, nod: -0.1 * back + 0.06 * away + 0.24 * sigh - 0.08 * rise, turn: -toward * TURNS * away, tilt: toward * (0.1 * away + 0.12 * rise) },
    ...sided(toward, hand, other),
  };
  const spent = mixFace(BEAMING, SPENT, smooth(0.15, REACHES, w));
  const sighing = mixFace(mixFace(spent, GLAD, smooth(FLICK[0] + 0.1, FLICK[1], w)), SIGHING, sigh);
  const face = mixFace(mixFace(sighing, GLAD, rise), PLAIN, smooth(RISE[2] - 0.25, PHEW, w));
  return { tilt: 0, turn: 0, body, face };
}
