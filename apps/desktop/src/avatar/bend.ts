import { LEVEL, LIMP, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { GLAD, SPENT } from "./faces.ts";
import { smooth } from "./flight.ts";
import { lifting } from "./lift.ts";
import { dropped, placed, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// Each part of it begins before the one before is done: her other hand folds in behind her head
/// as her arms get up, her hips are going out as it takes hold, and her arms are letting go as she
/// comes upright.
export const BEND = 6.2;
const UP = [0.2, 1.5] as const;
const FOLDS = [1.2, 2.0] as const;
const OVER = [1.75, 3.15, 3.8, 5.0] as const;
const DOWN = [4.5, 5.8] as const;
/// Her hips lead her spine over by this long, and her head follows it by as much.
const LEADS = 0.18;
/// The other arm, its elbow up and out and its forearm folded in behind her head to take hold of
/// the one that is straight up.
const HELD: Arm = { ...LIMP, raise: 0.9, swing: 0.4, bend: 1.2, twist: 1.9, grip: 0.5, shrug: 0.4 };
const HIGH = 0.97;
/// She curves over this far, in radians, her weight going the other way to keep her standing.
const CURVES = 0.5;
/// On their way up and down her arms come a little forward with their elbows this bent, her hands
/// hanging from her wrists behind them, so they are swung and not hoisted.
const SWEEPS = 0.35;
const SOFT = 0.7;
const TRAILS = 0.6;

/// She swings both arms up together, the one toward the middle of the screen, to her right on it
/// (1) or her left (-1), straight up, takes it behind her head with her other hand, leans a little
/// the wrong way first and eases over away from it.
export function bending(w: number, toward: number): Stance {
  const [lift, fall] = [lifting(UP[0], UP[1], w), dropped(DOWN[0], DOWN[1], w)];
  const up = lift.up * (1 - fall);
  const [rising, falling] = [4 * lift.up * (1 - lift.up), 4 * fall * (1 - fall)];
  const gathers = there(0.05, 0.4, 1.0, w);
  const reach = there(UP[1] - 0.35, UP[1] + 0.15, UP[1] + 0.9, w);
  const folds = placed(FOLDS[0], FOLDS[1], w) * (1 - dropped(DOWN[0] - 0.25, DOWN[0] + 0.45, w));
  const turned = placed(FOLDS[0] - 0.2, FOLDS[1] - 0.25, w) * (1 - dropped(DOWN[0], DOWN[0] + 0.7, w));
  const away = there(OVER[0] - 0.5, OVER[0] + 0.05, OVER[0] + 0.7, w);
  const over = smooth(OVER[0], OVER[1], w) * (1 - smooth(OVER[2], OVER[3], w));
  const hips = smooth(OVER[0] - LEADS, OVER[1] - LEADS, w) * (1 - smooth(OVER[2] - LEADS, OVER[3] - LEADS, w));
  const head = smooth(OVER[0] + LEADS, OVER[1] + LEADS, w) * (1 - smooth(OVER[2] + LEADS, OVER[3], w));
  const pull = there(OVER[1] - 0.3, OVER[1] + 0.3, OVER[2] + 0.3, w);
  const out = there(DOWN[0] + 0.3, DOWN[1], BEND - 0.05, w);
  const lifted: Arm = {
    ...LIMP,
    raise: HIGH * up,
    swing: SWEEPS * (rising + 0.6 * falling),
    bend: SOFT * lift.elbow + 0.4 * falling,
    flex: TRAILS * lift.wrist - 0.35 * falling - 0.2 * reach,
    grip: 0.3 * lift.wrist,
    splay: 0.2 * reach,
    shrug: 0.3 * lift.shoulder + 0.4 * reach,
  };
  const reaching: Arm = { ...lifted, bend: lifted.bend + 0.12 * over + 0.08 * pull, flex: lifted.flex - 0.3 * over, shrug: lifted.shrug + 0.5 * over };
  const holding: Arm = {
    ...lifted,
    raise: (HIGH + (HELD.raise - HIGH) * folds) * up,
    swing: lifted.swing + HELD.swing * folds,
    bend: lifted.bend + HELD.bend * folds,
    twist: HELD.twist * turned,
    grip: lifted.grip + HELD.grip * folds,
    splay: lifted.splay * (1 - folds),
    shrug: lifted.shrug + HELD.shrug * folds,
  };
  const body: Body = {
    ...STILL,
    side: -toward * CURVES * (over + 0.15 * pull) + toward * 0.07 * away,
    shift: toward * 0.45 * hips - toward * 0.08 * away,
    bow: 0.04 * gathers - 0.06 * reach - 0.05 * over + 0.1 * out,
    crouch: 0.05 * gathers + 0.07 * out,
    head: { ...LEVEL, nod: 0.06 * gathers - 0.1 * reach - 0.06 * head + 0.1 * out, tilt: -toward * 0.12 * head, turn: toward * 0.08 * head },
    ...sided(toward, reaching, holding),
  };
  const face = mixFace(mixFace(mixFace(PLAIN, SPENT, over), GLAD, out), PLAIN, smooth(BEND - 0.5, BEND, w));
  return { tilt: 0, turn: 0, body, face };
}
