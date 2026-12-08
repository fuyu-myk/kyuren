/// A bone as the model gives it: its name and its parent's index, or -1 at the root.
export type BoneOf = { name: string; parent: number };

/// A rigid body as the model gives it: the bone it is on, or -1, whether physics moves it or it
/// only follows its bone, the collision group it is in, the groups it collides with as bits, and
/// how thick it is.
export type BodyOf = { bone: number; dynamic: boolean; group: number; mask: number; radius: number };

/// A bone swung by a spring toward its child, as thick as its body, and hanging from her head or not.
export type Spring = { bone: number; child: number; radius: number; mask: number; hair: boolean };

/// The springs, and the bodies that only follow their bones, which the springs are kept out of.
export type Plan = { springs: Spring[]; colliders: number[] };

/// Weights hung on a chain so the physics swings it; they carry nothing that is drawn.
const WEIGHT = /(?:錘|锤|weight|_physics)$/i;
const HEAD = "頭";

/// Every bone the model's own physics moves, swung by a spring instead, toward the child that
/// carries the chain on: so a model's hair, twin tails, skirt and bows move however they are named.
export function planOf(bones: BoneOf[], bodies: BodyOf[]): Plan {
  const children = new Map<number, number[]>();
  bones.forEach((bone, index) => children.set(bone.parent, [...(children.get(bone.parent) ?? []), index]));
  const moved = new Set(bodies.filter((body) => body.dynamic).map((body) => body.bone));
  const underHead = (index: number): boolean => {
    for (let at = bones[index]?.parent ?? -1, seen = 0; at >= 0 && seen < bones.length; at = bones[at]?.parent ?? -1, seen++) {
      if (bones[at]?.name === HEAD) return true;
    }
    return false;
  };

  const springs: Spring[] = [];
  const sprung = new Set<number>();
  for (const body of bodies) {
    const bone = bones[body.bone];
    if (!body.dynamic || !bone || sprung.has(body.bone) || WEIGHT.test(bone.name)) continue;
    const kids = (children.get(body.bone) ?? []).filter((kid) => !WEIGHT.test(bones[kid]?.name ?? ""));
    const child = kids.find((kid) => moved.has(kid)) ?? kids[0];
    if (child === undefined) continue;
    sprung.add(body.bone);
    springs.push({ bone: body.bone, child, radius: body.radius, mask: body.mask, hair: underHead(body.bone) });
  }
  const colliders = bodies.flatMap((body, index) => (!body.dynamic && bones[body.bone] ? [index] : []));
  return { springs, colliders };
}

/// Whether a spring is kept out of a body, as the model says its own bodies collide.
export function collides(spring: Spring, body: BodyOf): boolean {
  return ((spring.mask >> body.group) & 1) === 1;
}

/// The springs move in steps of one length, so they swing alike however often she is drawn.
export const STEP = 1 / 60;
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
