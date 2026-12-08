import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAIN } from "./face.ts";
import { fidgeting, fidgetLength, FIDGETS, idling, WAITING, type Idling } from "./fidget.ts";
import { gestureLength, GESTURES, gesturing } from "./gesture.ts";
import type { Screen } from "./placement.ts";
import { paced, STEADY, taken, takeOf } from "./take.ts";
import { TOTTER } from "./totter.ts";

const screen: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 420, hand: { x: 46, y: 445 } };
const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
const CHANCES = [0, 0.13, 0.31, 0.5, 0.77, 0.999];

test("no two takes are alike, and each stays near the plain one", () => {
  const takes = CHANCES.map(takeOf);
  assert.equal(new Set(takes.map((take) => JSON.stringify(take))).size, CHANCES.length);
  assert.deepEqual(takeOf(0.31), takeOf(0.31));
  for (const take of takes) {
    assert.ok(Math.abs(take.early) <= 0.035 && Math.abs(take.uneven) <= 0.02);
    assert.ok(take.body > 0.8 && take.body < 1.2 && take.head > 0.8 && take.head < 1.2);
  }
});

test("a take moves when things happen but not where it starts or ends, and time only runs forward", () => {
  for (const take of CHANCES.map(takeOf)) {
    assert.equal(paced(0, 5, take), 0);
    assert.ok(Math.abs(paced(5, 5, take) - 5) < 1e-9);
    let [was, far] = [0, 0];
    for (let w = 0.01; w <= 5; w += 0.01) {
      const now = paced(w, 5, take);
      assert.ok(now > was, "forward");
      far = Math.max(far, Math.abs(now - w));
      was = now;
    }
    assert.ok(far > 0.01 && far < 0.3, `as much as ${far.toFixed(2)} s early or late`);
  }
  assert.equal(paced(2, 5, STEADY), 2);
});

test("a take changes her spine and head and leaves her arms and feet as they were set", () => {
  const stance = gesturing("phew", TOTTER + 1.9, screen);
  const other = taken(stance, 1.9, 3.3, takeOf(0.31));
  assert.deepEqual([other.body.left, other.body.right, other.body.toes, other.body.eyes], [stance.body.left, stance.body.right, stance.body.toes, stance.body.eyes]);
  assert.notEqual(other.body.bow, stance.body.bow);
  assert.notEqual(other.body.head.nod, stance.body.head.nod);
  assert.equal(taken(stance, 1.9, 3.3, STEADY), stance);
});

test("in any take a gesture and a thing of her own still begin and end as she stands, with no jump", () => {
  for (const take of CHANCES.map(takeOf)) {
    for (const gesture of GESTURES) {
      const end = gesturing(gesture, gestureLength(gesture), screen, take);
      assert.ok(numbers(end.body).every((value) => Math.abs(value) < 1e-9), `${gesture}: still at its end`);
      let was = numbers(gesturing(gesture, TOTTER, screen, take).body);
      const plain = numbers(gesturing(gesture, TOTTER, screen).body);
      assert.ok(was.every((value, k) => Math.abs(value - plain[k]!) < 1e-12), `${gesture}: begun as the plain one is`);
      for (let w = TOTTER; w <= gestureLength(gesture); w += 1 / 120) {
        const now = numbers(gesturing(gesture, w, screen, take).body);
        assert.ok(Math.max(...now.map((value, k) => Math.abs(value - was[k]!))) < 0.15, `${gesture} at ${w.toFixed(2)}`);
        was = now;
      }
    }
    for (const fidget of FIDGETS) {
      const doing: Idling = { doing: fidget, since: 0, cut: null, last: null, take };
      for (const w of [0, fidgetLength(fidget)]) {
        const end = fidgeting(doing, w, 1)!;
        assert.ok(numbers(end.stance.body).every((value) => Math.abs(value) < 1e-9), `${fidget}: still at its ends`);
        assert.deepEqual(end.stance.face, PLAIN);
      }
      let was = numbers(fidgeting(doing, 0, 1)!.stance.body);
      for (let w = 0; w <= fidgetLength(fidget); w += 1 / 120) {
        const now = numbers(fidgeting(doing, w, 1)!.stance.body);
        assert.ok(Math.max(...now.map((value, k) => Math.abs(value - was[k]!))) < 0.1, `${fidget} at ${w.toFixed(2)}`);
        was = now;
      }
    }
  }
});

test("each thing she begins of her own is given a take of its own", () => {
  let seed = 3;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const first = idling(WAITING, 1, true, chance, "stretch");
  const second = idling(WAITING, 1, true, chance, "stretch");
  assert.notDeepEqual(first.take, STEADY);
  assert.notDeepEqual(first.take, second.take);
  assert.notDeepEqual(fidgeting(first, 3, 1)!.stance.body, fidgeting(second, 3, 1)!.stance.body);
});
