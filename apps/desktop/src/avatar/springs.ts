/// A point in her world, in the model's own units.
export type Point = [number, number, number];

/// A bone as the model gives it: its name, its parent's index or -1 at the root, and where it is as
/// she was made.
export type BoneOf = { name: string; parent: number; at: Point };

/// A rigid body as the model gives it: the bone it is on, or -1, whether physics moves it or it
/// only follows its bone, the collision group it is in, the groups it collides with as bits, and
/// how thick it is.
export type BodyOf = { bone: number; dynamic: boolean; group: number; mask: number; radius: number };

/// What a chain is: hair hanging from her head, clothes hanging from her body, or something held
/// out from her, such as a bow, a loop of hair or a ring of light, which keeps its shape.
export type Kind = "hair" | "cloth" | "held";

/// A bone swung by a spring toward its child, as thick as its body, what its chain is, and the bone
/// its chain hangs from, or -1 for none, which carries the shape it is pulled back to.
export type Spring = { bone: number; child: number; radius: number; mask: number; kind: Kind; anchor: number };

/// The springs, and the bodies that only follow their bones, which the springs are kept out of.
export type Plan = { springs: Spring[]; colliders: number[] };

/// How a kind of chain swings: how hard it is pulled back to the shape it was made in, in her own
/// falls, and how soon its swing dies, as a share of what stops it just short of swinging past.
export type Feel = { back: number; damping: number };

/// How the springs swing. The share of her weight her hair and clothes hang with, which none keeps
/// them in the shape they were made in; the share of her own pushes, leaps and falls they feel;
/// whether they are kept out of her body; and how far from straight down, in radians, a chain must
/// point to be held out rather than hang.
export type Tuning = { hair: Feel; cloth: Feel; held: Feel; weight: number; felt: number; collide: boolean; outward: number };

export const TUNED: Tuning = {
  hair: { back: 2, damping: 0.65 },
  cloth: { back: 1, damping: 0.75 },
  held: { back: 4, damping: 0.65 },
  weight: 0.25,
  felt: 1,
  collide: true,
  outward: 1.3,
};

/// How hard a link is pulled back, in units per second squared, and how fast its swing dies, per
/// second. Pulled alike however long, a push bends short links and long alike; damped for how fast
/// it swings, a short ribbon dies away as soon as a long tail.
export function swingOf(feel: Feel, length: number, gravity: number): { pull: number; fades: number } {
  const pull = feel.back * gravity;
  return { pull, fades: length > 0 ? 2 * feel.damping * Math.sqrt(pull / length) : 0 };
}

/// Weights hung on a chain so the physics swings it; they carry nothing that is drawn.
const WEIGHT = /(?:錘|锤|weight|_physics)$/i;
const HEAD = "頭";

/// Every bone the model's own physics moves, swung by a spring instead, toward the child that
/// carries the chain on: so a model's hair, twin tails, skirt and bows move however they are named.
export function planOf(bones: BoneOf[], bodies: BodyOf[], outward = TUNED.outward): Plan {
  const children = new Map<number, number[]>();
  bones.forEach((bone, index) => children.set(bone.parent, [...(children.get(bone.parent) ?? []), index]));
  const moved = new Set(bodies.filter((body) => body.dynamic).map((body) => body.bone));

  const found: Omit<Spring, "kind" | "anchor">[] = [];
  const sprung = new Map<number, number>();
  for (const body of bodies) {
    const bone = bones[body.bone];
    if (!body.dynamic || !bone || sprung.has(body.bone) || WEIGHT.test(bone.name)) continue;
    const kids = (children.get(body.bone) ?? []).filter((kid) => !WEIGHT.test(bones[kid]?.name ?? ""));
    const child = kids.find((kid) => moved.has(kid)) ?? kids[0];
    if (child === undefined) continue;
    sprung.set(body.bone, child);
    found.push({ bone: body.bone, child, radius: body.radius, mask: body.mask });
  }

  const kindOf = (index: number): Kind => {
    let root = index;
    for (let seen = 0; sprung.has(bones[root]?.parent ?? -1) && seen < bones.length; seen++) root = bones[root]!.parent;
    let end = root;
    for (let seen = 0; sprung.has(end) && seen < bones.length; seen++) end = sprung.get(end)!;
    if (pointsFromDown(bones[root]?.at, bones[end]?.at) > outward) return "held";
    return underHead(bones, root) ? "hair" : "cloth";
  };
  const anchorOf = (index: number): number => {
    let at = index;
    for (let seen = 0; seen < bones.length; seen++) {
      const up = bones[at]?.parent ?? -1;
      if (up < 0 || sprung.get(up) !== at) return up;
      at = up;
    }
    return -1;
  };
  const springs = found.map((spring) => ({ ...spring, kind: kindOf(spring.bone), anchor: anchorOf(spring.bone) }));
  const colliders = bodies.flatMap((body, index) => (!body.dynamic && bones[body.bone] ? [index] : []));
  return { springs, colliders };
}

function underHead(bones: BoneOf[], index: number): boolean {
  for (let at = bones[index]?.parent ?? -1, seen = 0; at >= 0 && seen < bones.length; at = bones[at]?.parent ?? -1, seen++) {
    if (bones[at]?.name === HEAD) return true;
  }
  return false;
}

/// How far a chain from one point to another points from straight down, in radians.
function pointsFromDown(from: Point | undefined, to: Point | undefined): number {
  if (!from || !to) return 0;
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(x, y, z);
  return length > 0 ? Math.acos(Math.min(1, Math.max(-1, -y / length))) : 0;
}

/// Whether a spring is kept out of a body, as the model says its own bodies collide.
export function collides(spring: Spring, body: BodyOf): boolean {
  return ((spring.mask >> body.group) & 1) === 1;
}

/// The springs move in steps of one length, so they swing alike however often she is drawn.
export const STEP = 1 / 120;
/// After a stall they are caught up by no more than this, so a pause is not followed by a burst.
const CATCH_UP = 0.1;

/// The steps a frame takes and the time still owed after them. Rounded, so frames a little either
/// side of a step's length take one each, never none and then two.
export function stepped(owed: number, delta: number): { steps: number; owed: number } {
  if (!Number.isFinite(delta) || delta <= 0) return { steps: 0, owed };
  const due = owed + Math.min(delta, CATCH_UP);
  const steps = Math.max(0, Math.round(due / STEP));
  return { steps, owed: due - steps * STEP };
}

/// A bone's turn, which can be copied.
type Turn<T> = { copy(from: T): unknown; clone(): T };

/// The springs stepped over each frame. The model puts every bone back as it was made before its
/// physics runs, so a frame too short to step is given back the turns the last step left.
export function stepper<T extends Turn<T>>(turns: T[], step: (steps: number) => void): { update: (delta: number) => void; reset: () => void } {
  const kept = turns.map((turn) => turn.clone());
  const keep = () => kept.forEach((one, k) => one.copy(turns[k]!));
  let owed = 0;
  return {
    update: (delta) => {
      const next = stepped(owed, delta);
      owed = next.owed;
      if (next.steps === 0) {
        turns.forEach((turn, k) => turn.copy(kept[k]!));
        return;
      }
      step(next.steps);
      keep();
    },
    reset: () => {
      owed = 0;
      keep();
    },
  };
}

/// Where she stood when last drawn, how fast she was going, which is not known at first, and how
/// she is being pushed.
export type Carried = { at: Point; v: Point | null; push: Point };

/// A frame longer than this is a pause, after which how fast she goes is found afresh.
const PAUSE = 0.1;
/// A change in her speed is felt over about this long, in seconds, so an instant stop pushes as
/// much and as hard however often she is drawn.
const SPREAD = 0.06;

/// How she is being pushed, in units per second squared, after the frame that brought her here.
/// A frame of no time changes nothing. A pause is not a push, nor is going faster than the fastest,
/// which is a jump from one place to another.
export function carried(was: Carried | null, at: Point, dt: number, fastest: number): Carried {
  const still: Point = [0, 0, 0];
  const lost: Carried = { at, v: null, push: still };
  if (was && !(dt > 0)) return was;
  if (!was || dt > PAUSE) return lost;
  const v = at.map((value, k) => (value - was.at[k]!) / dt) as Point;
  if (!v.every(Number.isFinite) || Math.hypot(...v) > fastest) return lost;
  if (!was.v) return { at, v, push: still };
  const share = 1 - Math.exp(-dt / SPREAD);
  const push = v.map((value, k) => was.push[k]! + ((value - was.v![k]!) / dt - was.push[k]!) * share) as Point;
  return { at, v, push };
}

/// What her hair and clothes feel besides their pull back to shape, in units per second squared: the
/// share of her weight they hang with, and her pushes the other way. Falling freely, nothing.
export function felt(push: Point, gravity: number, tuning: Pick<Tuning, "weight" | "felt">): Point {
  return [-tuning.felt * push[0], -tuning.weight * gravity - tuning.felt * push[1], -tuning.felt * push[2]];
}
