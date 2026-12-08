/// One arm: raised out to the side from hanging at her side (0) to straight up (1), swung forward
/// and up (positive, in radians) or back (negative), bent forward at the elbow from straight (0)
/// through a right angle (1) and on, the upper arm turned out on its length (twist, in radians) so
/// a bent forearm swings out to her side, and the fingers curled from open (0) to a fist (1).
export type Arm = { raise: number; swing: number; bend: number; twist: number; grip: number };

/// How she holds herself as she moves, on top of the pose she idles in. The knees sink with her
/// feet where they stand (crouch) or draw up under her off the ground (tuck); one foot goes
/// forward as the other goes back and up (kick, from -1 to 1, the left forward when positive); her
/// feet trail out to one side (trail, toward her left when positive) or part, each to its own side
/// (apart); and she bends forward at the waist (bow, in radians).
export type Body = { crouch: number; tuck: number; kick: number; trail: number; apart: number; bow: number; left: Arm; right: Arm };

export const LIMP: Arm = { raise: 0, swing: 0, bend: 0, twist: 0, grip: 0 };
export const STILL: Body = { crouch: 0, tuck: 0, kick: 0, trail: 0, apart: 0, bow: 0, left: LIMP, right: LIMP };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function mixArm(a: Arm, b: Arm, k: number): Arm {
  return {
    raise: mix(a.raise, b.raise, k),
    swing: mix(a.swing, b.swing, k),
    bend: mix(a.bend, b.bend, k),
    twist: mix(a.twist, b.twist, k),
    grip: mix(a.grip, b.grip, k),
  };
}

export function mixBody(a: Body, b: Body, k: number): Body {
  return {
    crouch: mix(a.crouch, b.crouch, k),
    tuck: mix(a.tuck, b.tuck, k),
    kick: mix(a.kick, b.kick, k),
    trail: mix(a.trail, b.trail, k),
    apart: mix(a.apart, b.apart, k),
    bow: mix(a.bow, b.bow, k),
    left: mixArm(a.left, b.left, k),
    right: mixArm(a.right, b.right, k),
  };
}

/// The arm that reaches for something to her side, the left as she faces out if it is to the
/// right of the screen, and the other free.
export function sided(across: number, reaching: Arm, free: Arm): Pick<Body, "left" | "right"> {
  return across > 0 ? { left: reaching, right: free } : { left: free, right: reaching };
}
