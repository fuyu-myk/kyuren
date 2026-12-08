import assert from "node:assert/strict";
import { test } from "node:test";
import { STILL } from "./body.ts";
import type { Placement } from "./entrance.ts";
import { PLAIN } from "./face.ts";
import { STILLED, swayed, type Sway } from "./sway.ts";

const TALL = 380;

const place = (x: number, y: number, turn = 0, tilt = 0): Placement => ({ x, y, tilt, turn, body: STILL, face: PLAIN, standing: false, whole: true, holds: null });

/// Her upper body over a path, a frame at a time, and how it leant at each.
function through(path: (t: number) => Placement, length: number, fps = 60): { t: number; sway: Sway }[] {
  const dt = 1 / fps;
  let sway = swayed(STILLED, path(0), TALL, dt);
  const seen = [];
  for (let t = dt; t <= length + 1e-9; t += dt) {
    sway = swayed(sway, path(t), TALL, dt);
    seen.push({ t, sway });
  }
  return seen;
}

/// Falling at four of her heights a second until she lands at a third of a second, then standing.
const landing = (t: number) => place(500, 900 - 4 * TALL * Math.max(0, 1 / 3 - t));

test("standing still, she holds herself as she is", () => {
  for (const { sway } of through(() => place(500, 900), 2)) assert.deepEqual(sway.lean, { bend: 0, side: 0, twist: 0 });
});

test("landing, she bows under her weight, comes back past upright and settles", () => {
  const seen = through(landing, 2.5);
  const bends = seen.map(({ sway }) => sway.lean.bend);
  const after = seen.filter(({ t }) => t > 1 / 3);
  assert.ok(Math.max(...bends) > 0.15 && Math.max(...bends) < 0.4, `bowed ${Math.max(...bends).toFixed(2)}`);
  assert.ok(Math.min(...after.map(({ sway }) => sway.lean.bend)) < -0.01, "back past upright");
  assert.ok(Math.abs(seen[seen.length - 1]!.sway.lean.bend) < 0.01, "settled");
  assert.ok(Math.min(...seen.filter(({ t }) => t < 1 / 3).map(({ sway }) => sway.lean.bend)) <= 0, "straighter, not bowed, as she falls");
});

test("pushed toward the screen's right, she leans away from it, or back if she faces that way", () => {
  const pushed = (turn: number) => through((t) => place(500 + 6 * TALL * t * t, 900, turn), 0.15).at(-1)!.sway.lean;
  const facingOut = pushed(0);
  assert.ok(facingOut.side < -0.05 && Math.abs(facingOut.bend) < 0.01, `facing out ${JSON.stringify(facingOut)}`);
  const facingRight = pushed(1.2);
  assert.ok(facingRight.bend < -0.05 && Math.abs(facingRight.side) < Math.abs(facingOut.side), `facing right ${JSON.stringify(facingRight)}`);
});

test("turned quickly, her upper body lags behind her hips", () => {
  const turning = through((t) => place(500, 900, Math.min(1, 8 * t * t)), 0.2).at(-1)!.sway.lean;
  assert.ok(turning.twist < -0.03, `twisted ${turning.twist.toFixed(3)}`);
});

test("how far she gives does not depend on how often she is drawn", () => {
  const peak = (fps: number) => Math.max(...through(landing, 1.5, fps).map(({ sway }) => sway.lean.bend));
  const slow = peak(60);
  const fast = peak(144);
  assert.ok(Math.abs(slow - fast) / fast < 0.1, `${slow.toFixed(3)} at 60, ${fast.toFixed(3)} at 144`);
});

test("a long pause or a figure of no height is not felt, and she never gives further than she can", () => {
  let sway = swayed(STILLED, place(0, 0), TALL, 1 / 60);
  sway = swayed(sway, place(0, 0), TALL, 1 / 60);
  sway = swayed(sway, place(0, 0), TALL, 0.5);
  sway = swayed(sway, place(0, 0), TALL, 1 / 60);
  assert.deepEqual(sway.lean, { bend: 0, side: 0, twist: 0 }, "a pause is not a push");
  const moving = (t: number) => place(3 * TALL * t, 0);
  let hitch = swayed(STILLED, moving(0), TALL, 1 / 60);
  hitch = swayed(hitch, moving(1 / 60), TALL, 1 / 60);
  hitch = swayed(hitch, moving(0.5), TALL, 0.5 - 1 / 60);
  hitch = swayed(hitch, moving(0.5 + 1 / 60), TALL, 1 / 60);
  assert.ok(Math.abs(hitch.lean.side) < 0.01, "nor is a pause as she moves on as she was");
  let moved = swayed(STILLED, place(0, 0), TALL, 1 / 60);
  moved = swayed(moved, place(0, 0), TALL, 1 / 60);
  moved = swayed(moved, place(300, 0), TALL, 0.5);
  for (let k = 0; k < 3; k++) moved = swayed(moved, place(300, 0), TALL, 1 / 60);
  assert.deepEqual(moved.lean, { bend: 0, side: 0, twist: 0 }, "nor where she stands moving while she is not drawn");
  for (let k = 0; k < 30; k++) sway = swayed(sway, place(k % 2 ? 0 : 1400, k % 2 ? 0 : 900), TALL, 1 / 60);
  for (const value of Object.values(sway.lean)) assert.ok(Math.abs(value) <= 0.3, `leant ${value}`);
  let nothing = swayed(STILLED, place(0, 0), 0, 1 / 60);
  nothing = swayed(nothing, place(10, 10), 0, 1 / 60);
  for (const value of Object.values(nothing.lean)) assert.ok(Number.isFinite(value), "no height");
});
