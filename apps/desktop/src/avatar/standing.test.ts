import assert from "node:assert/strict";
import { test } from "node:test";
import type { Fidget } from "./fidget.ts";
import { resting, type Screen } from "./placement.ts";
import { STOOD, standingAt, stood, type Standing } from "./standing.ts";

const right: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 420, hand: { x: 46, y: 445 } };
const left: Screen = { ...right, rest: { x: 300, y: 905 } };
const run = (from: Standing, t0: number, seconds: number, voice: Parameters<typeof stood>[3], settled: number, chance: () => number, wanted?: Fidget) => {
  let now = from;
  for (let k = 1; k <= seconds * 60; k++) now = stood(now, t0 + k / 60, 1 / 60, voice, settled, chance, wanted);
  return now;
};

test("how she thinks is chosen afresh each time she starts to, and kept while she does", () => {
  const picks = [0.2, 0.5, 0.8];
  let calls = 0;
  const chance = () => picks[calls++ % 3]!;
  const first = run(STOOD, 0, 2, "thinking", 0, chance);
  assert.ok(first.manners.pondering > 0.99 && calls === 1, "one choice for the whole of it");
  const again = run(run(first, 2, 1, "idle", 0, chance), 3, 2, "thinking", 0, chance);
  assert.ok(again.manners.musing > 0.99, "the other pose the next time");
});

test("she does something of her own only settled and idle, and lets it go when asked something", () => {
  const never = run(STOOD, 0, 30, "idle", 0.9, () => 0.5);
  assert.equal(never.idle.doing, null, "not until she has settled");
  assert.equal(run(STOOD, 0, 30, "listening", 1, () => 0.5).idle.doing, null, "nor while she listens");
  const doing = run(STOOD, 0, 1, "idle", 1, () => 0.5, "stretch");
  assert.equal(doing.idle.doing, "stretch");
  const asked = stood(doing, 1.1, 1 / 60, "listening", 1, () => 0.5);
  assert.ok(asked.idle.cut !== null, "cut short as she is spoken to");
  assert.equal(run(asked, 1.1, 1, "listening", 1, () => 0.5).idle.doing, null);
});

test("what she does of her own is with the hand toward the middle of the screen, on top of how she stands", () => {
  const doing = run(STOOD, 0, 3.6, "idle", 1, () => 0.5, "nails");
  const [onRight, onLeft] = [standingAt(doing, resting(right), 3.6, 1, right), standingAt(doing, resting(left), 3.6, 1, left)];
  assert.ok(onRight.body.right.bend > 1 && onRight.body.left.bend < 1, "her right hand, resting on the right");
  assert.ok(onLeft.body.left.bend > 1 && onLeft.body.right.bend < 1, "her left, resting on the left");
  const idle = standingAt(run(run(STOOD, 0, 0.1, "idle", 0, () => 0.5), 0.1, 1, "idle", 1, () => 0.5), resting(right), 1.1, 1, right);
  assert.ok(idle.body.left.twist < -2 && idle.body.right.twist < -2, "idle, her hands behind her back");
  assert.deepEqual(idle.face, resting(right).face);
});

test("no arm jumps as what she does of her own begins, ends or is cut short", () => {
  const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
  for (const fidget of ["bangs", "nails", "stretch", "bend"] as const) {
    for (const cut of [null, 0.2, 1.5]) {
      let now = run(STOOD, 0, 1, "idle", 1, () => 0.5, fidget);
      let was = numbers(standingAt(now, resting(right), 1, 1, right).body);
      for (let t = 1; t < 9; t += 1 / 60) {
        now = stood(now, t, 1 / 60, cut !== null && t > 1 + cut ? "listening" : "idle", 1, () => 0.99);
        const arms = numbers(standingAt(now, resting(right), t, 1, right).body);
        const moved = Math.max(...arms.map((value, k) => Math.abs(value - was[k]!)));
        assert.ok(moved < (cut === null ? 0.2 : 0.35), `${fidget} cut ${cut} at ${t.toFixed(2)}: moved ${moved.toFixed(2)}`);
        was = arms;
      }
    }
  }
});
