import assert from "node:assert/strict";
import { test } from "node:test";
import { collides, planOf, stepped, type BodyOf, type BoneOf } from "./springs.ts";

/// A head with a twin tail and a fringe weighted as models from China weight theirs, and hips with
/// a skirt panel and a leg the skirt is kept out of.
const bones: BoneOf[] = [
  { name: "センター", parent: -1 },
  { name: "頭", parent: 0 },
  { name: "左Tail_01", parent: 1 },
  { name: "左Tail_02", parent: 2 },
  { name: "左Tail_03", parent: 3 },
  { name: "FHair_01", parent: 1 },
  { name: "FHair_01锤", parent: 5 },
  { name: "FHair_02", parent: 5 },
  { name: "下半身", parent: 0 },
  { name: "DressA_0", parent: 8 },
  { name: "DressA_1", parent: 9 },
  { name: "左足", parent: 8 },
];
const body = (bone: number, dynamic: boolean, group = 4, mask = 0xffff, radius = 0.3): BodyOf => ({ bone, dynamic, group, mask, radius });
const bodies: BodyOf[] = [
  body(1, false, 0),
  body(2, true, 6, 0xffbf),
  body(3, true, 6, 0xffbf),
  body(4, true, 6, 0xffbf),
  body(5, true),
  body(6, true),
  body(9, true, 8, 0xfeff, 0.05),
  body(11, false, 1),
];

test("every bone the model's physics moves is sprung toward the child carrying its chain, whatever it is named", () => {
  const { springs } = planOf(bones, bodies);
  assert.deepEqual(
    springs.map(({ bone, child }) => [bones[bone]?.name, bones[child]?.name]),
    [
      ["左Tail_01", "左Tail_02"],
      ["左Tail_02", "左Tail_03"],
      ["FHair_01", "FHair_02"],
      ["DressA_0", "DressA_1"],
    ],
  );
});

test("a chain's end with nowhere to point, and the weights hung on it, are not sprung", () => {
  const sprung = planOf(bones, bodies).springs.map((spring) => bones[spring.bone]?.name);
  assert.ok(!sprung.includes("左Tail_03"), "the tail's end");
  assert.ok(!sprung.includes("FHair_01锤"), "the weight");
});

test("what hangs from her head is told from what hangs from her body", () => {
  const hair = Object.fromEntries(planOf(bones, bodies).springs.map((spring) => [bones[spring.bone]?.name, spring.hair]));
  assert.deepEqual(hair, { 左Tail_01: true, 左Tail_02: true, FHair_01: true, DressA_0: false });
});

test("bodies that only follow their bones are what the springs are kept out of, as the model says they collide", () => {
  const { springs, colliders } = planOf(bones, bodies);
  assert.deepEqual(colliders, [0, 7]);
  const tail = springs[0]!;
  assert.ok(collides(tail, bodies[0]!) && collides(tail, bodies[7]!), "the tail is kept out of her head and legs");
  assert.ok(!collides(tail, body(2, false, 6)), "but not out of its own group");
});

test("a model with no physics, or a body on no bone, gives no springs", () => {
  assert.deepEqual(planOf(bones, []), { springs: [], colliders: [] });
  assert.deepEqual(planOf(bones, [body(-1, true), body(99, false)]), { springs: [], colliders: [] });
});

/// The steps taken over a run of frames, a frame at a time, as the springs are stepped.
function stepsOver(frames: number[]): number[] {
  let owed = 0;
  return frames.map((delta) => {
    const next = stepped(owed, delta);
    owed = next.owed;
    return next.steps;
  });
}

test("drawn sixty times a second, the springs step once a frame however the frames jitter", () => {
  const jittered = Array.from({ length: 600 }, (_, k) => 1 / 60 + (k % 2 ? 0.0004 : -0.0004));
  assert.ok(stepsOver(jittered).every((steps) => steps === 1));
});

test("drawn faster, the springs step as often as before, never twice in a frame", () => {
  for (const fps of [120, 144]) {
    const steps = stepsOver(Array.from({ length: fps * 10 }, () => 1 / fps));
    const total = steps.reduce((sum, one) => sum + one, 0);
    assert.ok(Math.abs(total - 600) <= 1, `${total} steps in ten seconds at ${fps}`);
    assert.ok(steps.every((one) => one <= 1), `at ${fps}`);
  }
});

test("a long pause is caught up only so far, and a frame of no time or none at all steps nothing", () => {
  assert.equal(stepsOver([2])[0], 6);
  assert.deepEqual(stepsOver([0, -1, Number.NaN, Number.POSITIVE_INFINITY]), [0, 0, 0, 0]);
  assert.equal(stepped(0.004, Number.NaN).owed, 0.004);
});
