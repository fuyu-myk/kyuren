import assert from "node:assert/strict";
import { test } from "node:test";
import { carried, collides, felt, planOf, stepped, stepper, swingOf, type BodyOf, type BoneOf, type Carried, type Point } from "./springs.ts";

/// A head with a twin tail hanging down her side and a fringe weighted as models from China weight
/// theirs, and hips with a skirt panel, a ring held out level around her waist, and a leg the skirt
/// is kept out of, and a loop of hair hung from the tail's middle.
const bones: BoneOf[] = [
  { name: "センター", parent: -1, at: [0, 10, 0] },
  { name: "頭", parent: 0, at: [0, 18, 0] },
  { name: "左Tail_01", parent: 1, at: [1, 19, 0] },
  { name: "左Tail_02", parent: 2, at: [1.5, 16, 0] },
  { name: "左Tail_03", parent: 3, at: [1.6, 12, 0] },
  { name: "FHair_01", parent: 1, at: [0, 19, 1] },
  { name: "FHair_01锤", parent: 5, at: [0, 18.5, 1] },
  { name: "FHair_02", parent: 5, at: [0, 18, 1.1] },
  { name: "下半身", parent: 0, at: [0, 12, 0] },
  { name: "DressA_0", parent: 8, at: [0, 12, 1] },
  { name: "DressA_1", parent: 9, at: [0, 10, 1.2] },
  { name: "左足", parent: 8, at: [1, 9, 0] },
  { name: "Ring_0", parent: 8, at: [0, 12, 1] },
  { name: "Ring_1", parent: 12, at: [0, 11.8, 3] },
  { name: "左Tail_B_01", parent: 3, at: [1.5, 16, 0.5] },
  { name: "左Tail_B_02", parent: 14, at: [1.5, 15, 1.5] },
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
  body(12, true),
  body(14, true),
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
      ["Ring_0", "Ring_1"],
      ["左Tail_B_01", "左Tail_B_02"],
    ],
  );
});

test("a chain's end with nowhere to point, and the weights hung on it, are not sprung", () => {
  const sprung = planOf(bones, bodies).springs.map((spring) => bones[spring.bone]?.name);
  assert.ok(!sprung.includes("左Tail_03"), "the tail's end");
  assert.ok(!sprung.includes("FHair_01锤"), "the weight");
});

test("what hangs from her head is told from what hangs from her body, and both from what is held out from her", () => {
  const kinds = Object.fromEntries(planOf(bones, bodies).springs.map((spring) => [bones[spring.bone]?.name, spring.kind]));
  assert.deepEqual(kinds, { 左Tail_01: "hair", 左Tail_02: "hair", FHair_01: "hair", DressA_0: "cloth", Ring_0: "held", 左Tail_B_01: "hair" });
  const steeper = Object.fromEntries(planOf(bones, bodies, 1.6).springs.map((spring) => [bones[spring.bone]?.name, spring.kind]));
  assert.equal(steeper.Ring_0, "cloth", "unless what counts as held out is set past it");
});

test("a chain is pulled back to its shape as what it hangs from turns, and a loop on a tail as the tail turns", () => {
  const anchors = Object.fromEntries(planOf(bones, bodies).springs.map((spring) => [bones[spring.bone]?.name, bones[spring.anchor]?.name]));
  assert.deepEqual(anchors, { 左Tail_01: "頭", 左Tail_02: "頭", FHair_01: "頭", DressA_0: "下半身", Ring_0: "下半身", 左Tail_B_01: "左Tail_02" });
  const rootless: BoneOf[] = [
    { name: "Hair_0", parent: -1, at: [0, 1, 0] },
    { name: "Hair_1", parent: 0, at: [0, 0, 0] },
  ];
  assert.equal(planOf(rootless, [body(0, true)]).springs[0]?.anchor, -1, "a chain at the model's root hangs from nothing");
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

test("drawn as often as they step, the springs step once a frame however the frames jitter, and twice at half that", () => {
  const jittered = (fps: number) => Array.from({ length: 600 }, (_, k) => 1 / fps + (k % 2 ? 0.0004 : -0.0004));
  assert.ok(stepsOver(jittered(120)).every((steps) => steps === 1));
  assert.ok(stepsOver(jittered(60)).every((steps) => steps === 2));
});

test("drawn faster than they step, the springs step as often as before, never twice in a frame", () => {
  for (const fps of [144, 165]) {
    const steps = stepsOver(Array.from({ length: fps * 10 }, () => 1 / fps));
    const total = steps.reduce((sum, one) => sum + one, 0);
    assert.ok(Math.abs(total - 1200) <= 1, `${total} steps in ten seconds at ${fps}`);
    assert.ok(steps.every((one) => one <= 1), `at ${fps}`);
  }
});

test("a long pause is caught up only so far, and a frame of no time or none at all steps nothing", () => {
  assert.equal(stepsOver([2])[0], 12);
  assert.deepEqual(stepsOver([0, -1, Number.NaN, Number.POSITIVE_INFINITY]), [0, 0, 0, 0]);
  assert.equal(stepped(0.004, Number.NaN).owed, 0.004);
});

/// A bone's turn, as one number.
class Turn {
  value = 0;
  copy(from: Turn): this {
    this.value = from.value;
    return this;
  }
  clone(): Turn {
    return new Turn().copy(this);
  }
}

test("a frame too short to step shows her hair where the last step left it, never as it was made", () => {
  for (const frames of [Array.from({ length: 240 }, () => 1 / 240), Array.from({ length: 240 }, () => 0.1 / 60), [1 / 120, 0, 1 / 120, Number.NaN, 1 / 120]]) {
    const bone = new Turn();
    let swung = 0;
    const springs = stepper([bone], (steps) => {
      swung += steps;
      bone.value = swung;
    });
    const seen = frames.map((delta) => {
      bone.value = 0;
      springs.update(delta);
      return bone.value;
    });
    const first = seen.findIndex((value) => value > 0);
    assert.ok(first >= 0 && seen.slice(first).every((value) => value > 0), `${seen.join(",")}`);
  }
});

test("reset, the springs keep how they were put and owe no time", () => {
  const bone = new Turn();
  let steps = 0;
  const springs = stepper([bone], (more) => (steps += more));
  springs.update(0.004);
  bone.value = 7;
  springs.reset();
  bone.value = 0;
  springs.update(0.001);
  assert.equal(bone.value, 7, "given back as it was put");
  assert.equal(steps, 0, "and the time owed before is forgotten");
});

const G = 200;
const FAST = 300;
/// Her feet over a run of frames a sixtieth of a second apart, and how she was pushed at each.
function pushes(path: (t: number) => Point, frames: number, dt = 1 / 60): Point[] {
  let was: Carried | null = null;
  const seen: Point[] = [];
  for (let k = 0; k < frames; k++) {
    was = carried(was, path(k * dt), dt, FAST);
    seen.push(was.push);
  }
  return seen;
}

test("standing or gliding along she is not pushed, and speeding up she is, by as much as she speeds up", () => {
  for (const push of pushes(() => [3, 4, 0], 10)) assert.deepEqual(push, [0, 0, 0]);
  for (const push of pushes((t) => [3 + 50 * t, 4, 0], 10)) assert.ok(Math.hypot(...push) < 1e-6);
  const falling = pushes((t) => [0, -0.5 * G * t * t, 0], 40).slice(30);
  for (const push of falling) assert.ok(Math.abs(push[1] + G) < 1e-3 * G && Math.abs(push[0]) < 1e-9, `${push}`);
});

test("a sudden stop pushes her hair as much and as hard however often she is drawn", () => {
  const felt = (hz: number) => {
    const dt = 1 / hz;
    const path = (t: number): Point => [0, -90 * Math.min(t, 0.5), 0];
    const seen = pushes(path, Math.round(hz), dt).slice(Math.round(0.5 * hz));
    return { total: seen.reduce((sum, push) => sum + push[1] * dt, 0), hardest: Math.max(...seen.map((push) => push[1])) };
  };
  const [slow, fast, faster] = [60, 120, 144].map(felt);
  for (const one of [slow, fast, faster]) assert.ok(Math.abs(one!.total - 90) < 0.03 * 90, `all of her stop is felt: ${one!.total}`);
  for (const one of [fast, faster]) assert.ok(Math.abs(one!.hardest / slow!.hardest - 1) < 0.1, `${one!.hardest} against ${slow!.hardest}`);
});

test("a pause, a first sight of her, or a jump from one place to another is not a push", () => {
  const first = carried(null, [0, 0, 0], 1 / 60, FAST);
  assert.deepEqual(first.push, [0, 0, 0]);
  const moving = carried(carried(first, [1, 0, 0], 1 / 60, FAST), [2.5, 0, 0], 1 / 60, FAST);
  assert.ok(moving.push[0] > 0, "speeding up, she is pushed");
  const paused = carried(moving, [40, 0, 0], 0.5, FAST);
  assert.deepEqual(paused.push, [0, 0, 0]);
  assert.deepEqual(carried(paused, [41, 0, 0], 1 / 60, FAST).push, [0, 0, 0], "her speed is found afresh after it");
  const jumped = carried(moving, [300, 0, 0], 1 / 60, FAST);
  assert.deepEqual(jumped.push, [0, 0, 0], "a jump across the screen");
  assert.deepEqual(carried(jumped, [301, 0, 0], 1 / 60, FAST).push, [0, 0, 0], "nor what follows it");
  assert.deepEqual(carried(moving, [Number.NaN, 0, 0], 1 / 60, FAST).push, [0, 0, 0]);
});

test("a frame of no time in the middle of a fall changes nothing of how she is pushed", () => {
  const fall = (t: number): Point => [0, -0.5 * G * t * t, 0];
  let was: Carried | null = null;
  for (let k = 0; k < 30; k++) was = carried(was, fall(k / 60), 1 / 60, FAST);
  const again = carried(was, fall(29 / 60), 0, FAST);
  assert.deepEqual(again, was);
  const next = carried(again, fall(30 / 60), 1 / 60, FAST);
  assert.ok(Math.abs(next.push[1] + G) < 1e-3 * G, `${next.push}`);
});

test("her hair feels nothing standing, floats as she falls, and is thrown down as she lands", () => {
  const shaped = { weight: 0, felt: 1 };
  const plain = (point: Point) => point.map((value) => value + 0);
  assert.deepEqual(plain(felt([0, 0, 0], G, shaped)), [0, 0, 0], "standing, nothing pulls it from how it was made");
  assert.deepEqual(plain(felt([0, -G, 0], G, shaped)), [0, G, 0], "falling, it floats up from how it hangs");
  assert.deepEqual(plain(felt([0, 5 * G, 0], G, shaped)), [0, -5 * G, 0], "landing, it is thrown down");
  assert.deepEqual(plain(felt([0, -G, 0], G, { weight: 1, felt: 1 })), [0, 0, 0], "with all its weight it is weightless falling");
  assert.deepEqual(plain(felt([0, 0, 0], G, { weight: 1, felt: 1 })), [0, -G, 0], "and with it, it hangs");
  assert.deepEqual(plain(felt([G, 0, 0], G, { weight: 0, felt: 0 })), [0, 0, 0], "and feels nothing if it is told to");
});

test("short links and long are bent alike by a push and die away alike, so ribbons do not flutter", () => {
  const feel = { back: 3, damping: 0.8 };
  const link = (length: number) => ({ ...swingOf(feel, length, G), length });
  const ribbon = link(0.13);
  const tail = link(0.9);
  assert.equal(ribbon.pull, 3 * G, "pulled back as hard as three of her falls");
  assert.equal(tail.pull, ribbon.pull, "however long");
  for (const one of [ribbon, tail]) {
    const swings = Math.sqrt(one.pull / one.length);
    assert.ok(Math.abs(one.fades / (2 * swings) - 0.8) < 1e-9, "each damped as much for how fast it swings");
  }
  assert.ok(ribbon.fades > tail.fades, "so the quicker ribbon is damped harder");
  assert.deepEqual(swingOf(feel, 0, G), { pull: 3 * G, fades: 0 }, "a link of no length does not swing");
});
