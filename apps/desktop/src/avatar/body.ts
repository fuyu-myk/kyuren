/// One arm: raised out to the side from hanging at her side (0) to straight up (1), swung forward
/// and up (positive, in radians) or back (negative), bent forward at the elbow from straight (0)
/// through a right angle (1) and on, the upper arm turned out on its length (twist, in radians) so
/// a bent forearm swings out to her side, the fingers curled from open (0) to a fist (1), the
/// shoulder drawn up toward her ear (shrug, from 0 to 1), the hand bent at the wrist toward her
/// palm (flex) or rocked in the plane of her palm toward her thumb (wag), the forearm turned on
/// its length to turn her palm over (roll), and her fingers fanned apart (splay), in radians.
export type Arm = { raise: number; swing: number; bend: number; twist: number; grip: number; shrug: number; flex: number; wag: number; roll: number; splay: number };

/// Her head, from where her idling leaves it, in radians: nodded down, turned toward her left, and
/// tipped toward her left shoulder.
export type Head = { nod: number; turn: number; tilt: number };

/// Her eyes, from looking straight out of her face, in radians: down, and toward her left.
export type Eyes = { nod: number; turn: number };

/// How she holds herself as she moves, on top of the pose she idles in. The knees sink with her
/// feet where they stand (crouch) or draw up under her off the ground (tuck); one foot goes
/// forward as the other goes back and up (kick, from -1 to 1, the left forward when positive); her
/// feet trail out to one side (trail, toward her left when positive) or part, each to its own side
/// (apart); her toes point down, lifting her heels where she stands (toes, from 0 to 1); her
/// weight goes over one foot, her hip rising on that side (shift, onto her left when positive);
/// and her spine bends forward (bow), curves over to her left (side) and turns her chest toward
/// her left (twist), each in radians.
export type Body = {
  crouch: number;
  tuck: number;
  kick: number;
  trail: number;
  apart: number;
  toes: number;
  shift: number;
  bow: number;
  side: number;
  twist: number;
  head: Head;
  eyes: Eyes;
  left: Arm;
  right: Arm;
};

export const LIMP: Arm = { raise: 0, swing: 0, bend: 0, twist: 0, grip: 0, shrug: 0, flex: 0, wag: 0, roll: 0, splay: 0 };
export const LEVEL: Head = { nod: 0, turn: 0, tilt: 0 };
export const AHEAD: Eyes = { nod: 0, turn: 0 };
export const STILL: Body = { crouch: 0, tuck: 0, kick: 0, trail: 0, apart: 0, toes: 0, shift: 0, bow: 0, side: 0, twist: 0, head: LEVEL, eyes: AHEAD, left: LIMP, right: LIMP };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/// Every number of one paired with the same number of the other, whatever they are made of, so a
/// part added to her is mixed without being named here.
function paired<T>(a: T, b: T, both: (a: number, b: number) => number): T {
  if (typeof a === "number") return both(a, b as number) as T;
  const from = a as Record<string, unknown>;
  const to = b as Record<string, unknown>;
  return Object.fromEntries(Object.keys(from).map((key) => [key, paired(from[key], to[key], both)])) as T;
}

export function mixBody(a: Body, b: Body, k: number): Body {
  return paired(a, b, (from, to) => mix(from, to, k));
}

export function mixArm(a: Arm, b: Arm, k: number): Arm {
  return paired(a, b, (from, to) => mix(from, to, k));
}

/// One arm with so much of what another does added to it.
export function addArm(a: Arm, b: Arm, k: number): Arm {
  return paired(a, b, (one, other) => one + other * k);
}

/// What one has her do on top of what the other does, as a wave begun before she is done landing.
export function addBody(a: Body, b: Body): Body {
  return paired(a, b, (one, other) => one + other);
}

/// The arm that reaches for something to her side, the left as she faces out if it is to the
/// right of the screen, and the other free.
export function sided(across: number, reaching: Arm, free: Arm): Pick<Body, "left" | "right"> {
  return across > 0 ? { left: reaching, right: free } : { left: free, right: reaching };
}
