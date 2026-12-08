import { addArm, LIMP, type Arm, type Body } from "./body.ts";
import { clamp, smooth } from "./flight.ts";
import { LOOSE, type Bearing } from "./manner.ts";
import { BREATH } from "./pose.ts";

/// She takes this long to settle once nothing is asked of her, and this long to be roused from it.
const SETTLES = 1.2;
const ROUSES = 0.4;
/// Settled, she stands with this much of her weight over one foot and her knees this far unlocked,
/// her head tipped this far the way her weight is for all of it, in radians.
const WEIGHT = 0.6;
const UNLOCKED = 0.025;
const TIPS = 0.06;
/// She changes legs when two slow rhythms of her own cross, so not at even times, and this sharply.
const RHYTHMS = [0.19, 0.11] as const;
const SHARP = 6;
/// How her arms hang with nothing to do: elbows a little bent, turned in so her hands hang in
/// front of her hips, fingers curled, and one not the mirror of the other.
const HANGS: Pick<Body, "left" | "right"> = {
  left: { ...LIMP, swing: 0.04, bend: 0.22, twist: -0.35, grip: 0.3, flex: 0.12 },
  right: { ...LIMP, swing: -0.03, bend: 0.16, twist: -0.3, grip: 0.34, flex: 0.14 },
};
/// An arm doing this much, summed over all it does, is held as she uses it and not loose at all.
const BUSY = 0.35;
/// Her shoulders rise this far with a breath, her elbows give this much a moment behind it, in
/// radians, and her arms drift forward and back this far, each in its own time, in radians a second.
const BREATHES = 0.03;
const GIVES = 0.015;
const BEHIND = 0.6;
const DRIFTS = 0.03;
const DRIFTING = { left: 0.37, right: 0.29 } as const;
/// Going to where her manner holds an arm she turns it there over this much of the way while it
/// is still straight and folds it over the rest, and coming away unfolds it first, so a forearm
/// is never swung round through her body.
const TURNS = 0.7;

/// How far she has settled a moment on, from held as she is told (0) to wholly at ease (1).
export function settling(was: number, resting: boolean, dt: number): number {
  if (!(dt > 0)) return was;
  return clamp(was + (resting ? dt / SETTLES : -dt / ROUSES));
}

const used = (arm: Arm) => Object.values(arm).reduce((sum, part) => sum + Math.abs(part), 0);

/// An arm with nothing to do hangs loose and moves a little with her breath, or is held where her
/// manner has it by so much; one she is using is left as she holds it.
function hung(arm: Arm, side: "left" | "right", t: number, held: Arm, hold: number): Arm {
  const breath = Math.sin((2 * Math.PI * t) / BREATH - BEHIND);
  const hangs = HANGS[side];
  const moving: Arm = {
    ...hangs,
    swing: hangs.swing + DRIFTS * Math.sin(DRIFTING[side] * t + (side === "left" ? 0 : 1.3)),
    bend: hangs.bend + GIVES * breath,
    shrug: BREATHES * (1 + breath),
  };
  const idle = 1 - smooth(0, BUSY, used(arm));
  const holding = { ...addArm(LIMP, held, smooth(0, TURNS, hold)), bend: held.bend * smooth(1 - TURNS, 1, hold) };
  return addArm(addArm(arm, moving, idle * (1 - hold)), holding, 1);
}

/// How far each hand is let go from where her manner holds it, from held (0) to free (1).
export type Freed = { left: number; right: number };
export const KEPT: Freed = { left: 0, right: 0 };

/// How she stands with so much of her settled: as far as she has, her weight is on one leg and
/// her manner has her arms, each less what she freed it for. Her feet stay as told, so nothing
/// slides.
export function atEase(body: Body, t: number, settled: number, manner: Bearing = LOOSE, freed: Freed = KEPT): Body {
  const eased = smooth(0, 1, settled);
  const hold = eased * manner.held;
  const weight = eased * manner.sway * WEIGHT * Math.tanh(SHARP * (Math.sin(RHYTHMS[0] * t) + 0.6 * Math.sin(RHYTHMS[1] * t + 2)));
  return {
    ...body,
    crouch: body.crouch + UNLOCKED * eased,
    shift: body.shift + weight,
    head: { nod: body.head.nod + eased * manner.head.nod, turn: body.head.turn + eased * manner.head.turn, tilt: body.head.tilt + (TIPS * weight) / WEIGHT + eased * manner.head.tilt },
    eyes: { nod: body.eyes.nod + eased * manner.eyes.nod, turn: body.eyes.turn + eased * manner.eyes.turn },
    left: hung(body.left, "left", t, manner.arms.left, hold * (1 - freed.left)),
    right: hung(body.right, "right", t, manner.arms.right, hold * (1 - freed.right)),
  };
}
