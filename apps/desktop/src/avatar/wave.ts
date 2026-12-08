import { LEVEL, LIMP, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { BEAMING, WARM } from "./faces.ts";
import { clamp, smooth } from "./flight.ts";
import { dropped, placed, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// She waves this long: her hand up by the first time, and let down between the last two.
export const WAVE = 2.4;
const UP = 0.5;
const DOWN = [1.7, 2.3] as const;
/// Her hand rocks this often and this far at first, in radians, each rock slower and smaller than
/// the last by these parts, since an even rock reads as a machine's.
const ROCKING = [0.3, 1.62] as const;
const ROCKS = 2.6;
const ROCKED = 0.55;
const SLOWER = 0.3;
const SMALLER = 0.35;
/// She leans from her waist and bends forward into it, her hips out the other way to carry it,
/// and her head tips later to go and later to come back, so it does not move as one with her waist.
const CURVES = 0.19;
const BOWS = 0.16;
const HIPS_OUT = 0.3;
const LEANING = [0.08, 0.72, 1.55, 2.25] as const;
const TIPS = 0.23;
const TIPPING = [0.34, 0.95, 1.8, WAVE] as const;
/// She comes up on her toes into it and bobs once more as she waves.
const RISES = 0.32;

/// A small wave from the wrist with the hand toward the middle of the screen, to her right on it
/// (1) or her left (-1). All of her stays upright: the lean and the bow are in her waist.
export function waving(w: number, toward: number): Stance {
  const up = placed(0, UP, w) * (1 - dropped(DOWN[0], DOWN[1], w));
  const folded = placed(0, 0.8 * UP, w) * (1 - dropped(DOWN[0] + 0.1, WAVE - 0.02, w));
  const rocks = clamp((w - ROCKING[0]) / (ROCKING[1] - ROCKING[0]));
  const rocking = smooth(ROCKING[0], ROCKING[0] + 0.2, w) * (1 - smooth(ROCKING[1] - 0.22, ROCKING[1], w));
  const turns = ROCKS * (ROCKING[1] - ROCKING[0]) * (rocks - (SLOWER * rocks * rocks) / 2);
  const wag = ROCKED * (1 - SMALLER * rocks) * rocking * Math.sin(2 * Math.PI * turns);
  const hand: Arm = { ...LIMP, raise: 0.12 * up, twist: 1.3 * up, bend: 1.55 * folded, wag };
  const leaning = placed(LEANING[0], LEANING[1], w) * (1 - smooth(LEANING[2], LEANING[3], w));
  const tipped = placed(TIPPING[0], TIPPING[1], w) * (1 - smooth(TIPPING[2], TIPPING[3], w));
  const body: Body = {
    ...STILL,
    bow: BOWS * leaning,
    side: toward * CURVES * leaning,
    shift: -toward * HIPS_OUT * leaning,
    toes: RISES * (there(0.1, 0.42, 0.85, w) + 0.6 * there(0.95, 1.2, 1.6, w)),
    head: { ...LEVEL, nod: -0.5 * BOWS * leaning, tilt: toward * TIPS * tipped },
    ...sided(toward, hand, LIMP),
  };
  const face = mixFace(mixFace(BEAMING, WARM, smooth(0, UP, w)), PLAIN, smooth(DOWN[0], WAVE, w));
  return { tilt: 0, turn: toward * 0.12 * leaning, body, face };
}
