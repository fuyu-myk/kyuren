import assert from "node:assert/strict";
import { test } from "node:test";
import { LIMP, mixArm, STILL, type Arm, type Body } from "./body.ts";
import { atEase, settling } from "./ease.ts";
import { bearing, IDLE } from "./manner.ts";

const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
const apart = (a: unknown, b: unknown) => Math.max(...numbers(a).map((value, k) => Math.abs(value - numbers(b)[k]!)));
const times = (length: number, step: number) => Array.from({ length: Math.round(length / step) }, (_, k) => k * step);
const WAVING: Arm = { ...LIMP, raise: 0.12, twist: 1.3, bend: 1.55 };

test("with nothing asked of them her arms hang loose, elbows a little bent and fingers curled, and not alike", () => {
  for (const t of times(40, 0.7)) {
    const { left, right } = atEase(STILL, t, 1);
    for (const arm of [left, right]) {
      assert.ok(arm.bend > 0.1 && arm.bend < 0.4, `her elbow a little bent, by ${arm.bend.toFixed(2)}`);
      assert.ok(arm.grip > 0.15 && arm.grip < 0.6, "her fingers curled, not in a fist");
      assert.ok(arm.twist < -0.1, "her forearm hanging in front of her, not out to her side");
      assert.ok(Math.abs(arm.raise) < 0.05 && Math.abs(arm.swing) < 0.2, "still at her side");
    }
    assert.ok(apart(left, right) > 0.03, "one arm not the mirror of the other");
  }
  const still = atEase(STILL, 3, 0);
  assert.ok(still.left.bend > 0.1 && still.right.bend > 0.1, "loose before she has settled too");
});

test("an arm she is using is held as she uses it, and the looseness comes back as it falls idle, without a step", () => {
  for (const arm of [WAVING, { ...LIMP, raise: 1, grip: 1 }, { ...LIMP, swing: -0.7, raise: 0.1, bend: 0.2 }]) {
    const eased = atEase({ ...STILL, left: arm }, 5, 1);
    assert.ok(apart(eased.left, arm) < 1e-9, "as she holds it");
    assert.ok(eased.right.bend > 0.1, "the other loose");
  }
  let was = atEase({ ...STILL, right: WAVING }, 5, 1).right;
  for (let k = 0.005; k <= 1; k += 0.005) {
    const now = atEase({ ...STILL, right: mixArm(WAVING, LIMP, k) }, 5, 1).right;
    assert.ok(apart(now, was) < 0.03, `a step of ${apart(now, was).toFixed(3)} with her arm ${k.toFixed(3)} of the way down`);
    was = now;
  }
  assert.ok(was.bend > 0.1 && was.bend < 0.4, "down, it hangs loose");
});

test("settled, her weight is on one leg, and now and then she takes a moment to change legs", () => {
  const shifts = times(240, 1 / 60).map((t) => atEase(STILL, t, 1).shift);
  const onOne = shifts.filter((shift) => Math.abs(shift) > 0.35).length / shifts.length;
  assert.ok(onOne > 0.75, `on one leg ${(100 * onOne).toFixed(0)}% of the time`);
  assert.ok(Math.max(...shifts.map(Math.abs)) < 0.8, "never thrown out over it");
  const changes = shifts.slice(1).filter((shift, k) => shift * shifts[k]! < 0).length;
  assert.ok(changes >= 3 && changes <= 30, `${changes} changes in four minutes`);
  const quickest = Math.max(...shifts.slice(1).map((shift, k) => Math.abs(shift - shifts[k]!)));
  assert.ok(quickest < 0.02, `a step of ${quickest.toFixed(3)}: taking a second or so over it`);
  const leaning = atEase(STILL, times(240, 0.5).find((t) => atEase(STILL, t, 1).shift > 0.4)!, 1);
  assert.ok(leaning.head.tilt > 0.01 && leaning.crouch > 0 && leaning.crouch < 0.06, "her head tipped the way her weight is, her knees unlocked");
});

test("her feet are never moved by it, and until she settles all but her loose arms is as she is told", () => {
  const told: Body = { ...STILL, crouch: 0.4, apart: 1.2, kick: 0.3, toes: 0.5, shift: 0.2, bow: 0.1, side: -0.05, twist: 0.1 };
  for (const t of times(60, 1.3)) {
    for (const settled of [0, 0.4, 1]) {
      const eased = atEase(told, t, settled);
      assert.deepEqual([eased.apart, eased.kick, eased.trail, eased.tuck, eased.toes], [told.apart, told.kick, told.trail, told.tuck, told.toes]);
    }
    const unsettled = atEase(told, t, 0);
    assert.deepEqual({ ...unsettled, left: LIMP, right: LIMP }, told);
  }
  const half = atEase(STILL, 20, 0.5);
  const whole = atEase(STILL, 20, 1);
  assert.ok(Math.abs(half.shift) > 0.05 && Math.abs(half.shift) < Math.abs(whole.shift), "part of the way as she settles");
});

test("she breathes in her shoulders, and her arms drift, each in its own time", () => {
  const arms = times(30, 0.05).map((t) => atEase(STILL, t, 1));
  const spread = (pick: (body: Body) => number) => Math.max(...arms.map(pick)) - Math.min(...arms.map(pick));
  assert.ok(spread((body) => body.left.shrug) > 0.02 && spread((body) => body.left.shrug) < 0.2, "her shoulders rising and falling");
  assert.ok(arms.every((body) => body.left.shrug >= 0 && body.right.shrug >= 0));
  assert.ok(spread((body) => body.left.swing) > 0.02 && spread((body) => body.left.swing - body.right.swing) > 0.02, "her arms drifting, not together");
  const steps = arms.slice(1).map((body, k) => apart([body.left, body.right], [arms[k]!.left, arms[k]!.right]));
  assert.ok(Math.max(...steps) < 0.02, `no step over ${Math.max(...steps).toFixed(3)}`);
});

test("she settles over a second or so once she rests, and is roused from it quickly, at any frame rate", () => {
  const run = (from: number, resting: boolean, length: number, dt: number) => times(length, dt).reduce((settled) => settling(settled, resting, dt), from);
  assert.ok(run(0, true, 0.5, 1 / 120) > 0.2 && run(0, true, 0.5, 1 / 120) < 0.8, "part settled after half a second");
  assert.equal(run(0, true, 3, 1 / 120), 1);
  assert.equal(run(1, false, 0.5, 1 / 120), 0);
  assert.ok(run(1, false, 0.1, 1 / 120) > 0.2, "not gone in a frame");
  assert.ok(Math.abs(run(0, true, 0.6, 1 / 60) - run(0, true, 0.6, 1 / 144)) < 0.02, "the same at 60 and 144 frames a second");
  for (const dt of [0, -1, Number.NaN]) assert.equal(settling(0.3, true, dt), 0.3);
  assert.equal(settling(0.3, true, 60), 1);
});

test("settled, her arms go where her manner holds them, less what she has freed them for, and come back as she is roused", () => {
  const manner = bearing(3, IDLE);
  const held = atEase(STILL, 3, 1, manner);
  assert.ok(held.left.twist < -2 && held.right.twist < -2 && held.left.swing < -0.2, "behind her back");
  const freed = atEase(STILL, 3, 1, manner, { left: 1, right: 0 });
  assert.ok(apart(freed.right, held.right) < 1e-9, "the hand she has not freed stays behind her");
  assert.ok(apart(freed.left, atEase(STILL, 3, 1).left) < 1e-9, "freed, they hang as they would");
  assert.ok(Math.abs(atEase(STILL, 3, 0, manner).left.twist) < 0.5, "not before she has settled");
  let was = atEase(STILL, 3, 1, manner);
  for (const k of times(1, 1 / 120)) {
    const now = atEase(STILL, 3, 1 - k, manner);
    assert.ok(apart(now, was) < 0.15, `no jump as she is roused, at ${k.toFixed(2)}`);
    was = now;
  }
  assert.deepEqual([held.apart, held.kick, held.trail, held.tuck, held.toes], [0, 0, 0, 0, 0]);
});

test("going behind her an arm turns while it is still straight and folds after, and comes away unfolded first", () => {
  const manner = bearing(3, IDLE);
  const to = manner.arms.left;
  const loose = atEase(STILL, 3, 1, manner, { left: 1, right: 1 }).left;
  for (let k = 0; k <= 1.0001; k += 0.05) {
    const arm = atEase(STILL, 3, 1, manner, { left: 1 - k, right: 1 - k }).left;
    const [turned, folded] = [(arm.twist - loose.twist) / (to.twist - loose.twist), (arm.bend - loose.bend) / (to.bend - loose.bend)];
    assert.ok(turned >= folded - 1e-9, `turned no less than folded at ${k.toFixed(2)}`);
    if (turned > 0.25 && turned < 0.75) assert.ok(arm.bend < 0.3, `still straight as it turns past her side, at ${k.toFixed(2)}`);
  }
});

test("her manner turns her head and eyes only as far as she has settled, and stills her swaying", () => {
  const manner = { ...bearing(3, IDLE), head: { nod: 0.1, turn: 0.2, tilt: 0 }, eyes: { nod: -0.1, turn: 0.1 }, sway: 0 };
  assert.deepEqual(atEase(STILL, 9, 0, manner).eyes, STILL.eyes);
  const settled = atEase(STILL, 9, 1, manner);
  assert.ok(Math.abs(settled.head.turn - 0.2) < 1e-9 && Math.abs(settled.eyes.nod + 0.1) < 1e-9);
  assert.equal(settled.shift, 0);
});

test("a shrug to a tune leaves her hands where they are behind her back", () => {
  const manner = bearing(50, IDLE);
  const plain = atEase(STILL, 50, 1, manner);
  const shrugging = atEase({ ...STILL, left: { ...LIMP, shrug: 0.3 } }, 50, 1, manner);
  assert.ok(apart({ ...shrugging.left, shrug: 0 }, { ...plain.left, shrug: 0 }) < 1e-9);
});
